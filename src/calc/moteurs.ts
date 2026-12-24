import { CSI, DEBOURS, DMTO, EMOLUMENTS, FORMALITES_HT, HCSF, MICRO, PLUS_VALUE, TVA } from './baremes'

const pct = (base: number, taux: number) => (base * taux) / 100

/* ---------- Vente ---------- */

/** Les honoraires sont exprimés en % du prix affiché, honoraires inclus. */
export function netVendeur(prix: number, honorairesPct: number, chargeAcquereur: boolean) {
  const honoraires = pct(prix, honorairesPct)
  const net = prix - honoraires
  return {
    honoraires,
    net,
    /** Prix inscrit dans l'acte, sur lequel se calculent les frais de notaire. */
    prixActe: chargeAcquereur ? net : prix,
    /** Pourcentage légal à afficher quand l'acquéreur paie les honoraires. */
    pctDuNet: net > 0 ? (honoraires / net) * 100 : 0,
  }
}

export const prixDepuisNet = (net: number, honorairesPct: number) => net / (1 - honorairesPct / 100)

/* ---------- Plus-value ---------- */

export function abattements(annees: number) {
  const a = Math.floor(annees)
  const impot = a >= 22 ? 100 : Math.max(0, a - 5) * 6
  const sociaux = a >= 30 ? 100 : a >= 22 ? 28 + (a - 22) * 9 : Math.max(0, a - 5) * 1.65
  return { impot, sociaux }
}

/** Taxe sur les plus-values élevées (art. 1609 nonies G du CGI), pour un cédant. */
export function surtaxe(pv: number) {
  if (pv <= 50_000) return 0
  if (pv <= 60_000) return pct(pv, 2) - (60_000 - pv) / 20
  if (pv <= 100_000) return pct(pv, 2)
  if (pv <= 110_000) return pct(pv, 3) - (110_000 - pv) / 10
  if (pv <= 150_000) return pct(pv, 3)
  if (pv <= 160_000) return pct(pv, 4) - (160_000 - pv) * 0.15
  if (pv <= 200_000) return pct(pv, 4)
  if (pv <= 210_000) return pct(pv, 5) - (210_000 - pv) * 0.2
  if (pv <= 250_000) return pct(pv, 5)
  if (pv <= 260_000) return pct(pv, 6) - (260_000 - pv) * 0.25
  return pct(pv, 6)
}

/** Le forfait de frais d'achat ne vaut que pour un bien acheté. */
export type Origine = 'achat' | 'heritage' | 'donation'

export interface PlusValueEntree {
  prixVente: number
  /** Honoraires et diagnostics payés par le vendeur. */
  fraisVente: number
  /** Prix payé, ou valeur déclarée si le bien a été reçu. */
  prixAchat: number
  origine?: Origine
  annees: number
  /** Vendeurs à parts égales. */
  cedants: number
  residencePrincipale: boolean
  /** Une autre exonération totale s'applique. */
  exoneration?: boolean
  /** Amortissements déduits en location meublée : la revente les ajoute à la plus-value. */
  amortissements?: number
  /** null : forfait de 7,5 % pour un achat, rien pour un bien reçu. */
  fraisAcquisition: number | null
  /** null : forfait de 15 %, ouvert après 5 ans. */
  travaux: number | null
}

export function plusValue(e: PlusValueEntree) {
  const acquisition = e.fraisAcquisition ?? ((e.origine ?? 'achat') === 'achat' ? pct(e.prixAchat, PLUS_VALUE.forfaitAcquisition) : 0)
  const travaux =
    e.travaux ?? (e.annees >= PLUS_VALUE.anneesForfaitTravaux ? pct(e.prixAchat, PLUS_VALUE.forfaitTravaux) : 0)
  const brute = Math.max(0, e.prixVente - e.fraisVente - e.prixAchat - acquisition - travaux + (e.amortissements ?? 0))
  const ab = abattements(e.annees)
  const exonere = e.residencePrincipale || !!e.exoneration || e.prixVente / e.cedants <= PLUS_VALUE.prixExonere
  const baseImpot = exonere ? 0 : brute * (1 - ab.impot / 100)
  const baseSociaux = exonere ? 0 : brute * (1 - ab.sociaux / 100)
  const impot = pct(baseImpot, PLUS_VALUE.impot)
  const sociaux = pct(baseSociaux, PLUS_VALUE.prelevementsSociaux)
  const taxe = surtaxe(baseImpot / e.cedants) * e.cedants
  return { acquisition, travaux, brute, abattements: ab, impot, sociaux, surtaxe: taxe, total: impot + sociaux + taxe }
}

/** Prix de vente et frais retenus pour la plus-value : les honoraires payés par le vendeur se déduisent du prix. */
export function venteImposable(prix: number, honorairesPct: number, chargeAcquereur: boolean, diagnostics: number) {
  const v = netVendeur(prix, honorairesPct, chargeAcquereur)
  return { prixVente: v.prixActe, fraisVente: (chargeAcquereur ? 0 : v.honoraires) + diagnostics }
}

/* ---------- Coût de l'attente ---------- */

export function coutAttente(
  e: { prix: number; evolutionAnnuelle: number; interets: number; charges: number; fonciere: number },
  mois: number,
) {
  const valeur = e.prix * (1 - Math.pow(1 + e.evolutionAnnuelle / 100, mois / 12))
  const credit = e.interets * mois
  const charges = e.charges * mois
  const fonciere = (e.fonciere / 12) * mois
  return { valeur, credit, charges, fonciere, total: valeur + credit + charges + fonciere }
}

/* ---------- Crédit ---------- */

/** Remboursement mensuel pour 1 € emprunté, hors assurance. */
function facteur(taux: number, annees: number) {
  const r = taux / 1200
  const n = annees * 12
  return r === 0 ? 1 / n : r / (1 - Math.pow(1 + r, -n))
}

export function mensualite(capital: number, taux: number, annees: number, assurance: number) {
  const horsAssurance = capital * facteur(taux, annees)
  const assuranceMois = pct(capital, assurance) / 12
  const n = annees * 12
  return {
    horsAssurance,
    assurance: assuranceMois,
    total: horsAssurance + assuranceMois,
    interets: Math.max(0, horsAssurance * n - capital),
    assuranceTotale: assuranceMois * n,
  }
}

export function amortissement(capital: number, taux: number, annees: number, assurance: number) {
  const m = mensualite(capital, taux, annees, assurance)
  let restant = capital
  return Array.from({ length: annees }, (_, i) => {
    let interets = 0
    let rembourse = 0
    for (let k = 0; k < 12; k++) {
      const int = (restant * taux) / 1200
      interets += int
      rembourse += m.horsAssurance - int
      restant -= m.horsAssurance - int
    }
    return { annee: i + 1, capital: rembourse, interets, assurance: m.assurance * 12, restant: Math.max(0, restant) }
  })
}

export function capaciteEmprunt(revenus: number, credits: number, taux: number, annees: number, assurance: number) {
  const mensualiteMax = Math.max(0, pct(revenus, HCSF.effortMax) - credits)
  const capital = mensualiteMax / (facteur(taux, annees) + assurance / 1200)
  return { mensualiteMax, capital, resteAVivre: revenus - credits - mensualiteMax }
}

/** Part des revenus prise par ces mensualités et par les autres crédits, en %. */
export const tauxEffort = (mensualites: number, credits: number, revenus: number) => ((mensualites + credits) / revenus) * 100

export interface FraisBancaires { garantiePct: number; dossier: number }

/** Emprunt qui couvre ce besoin et ses propres frais : la garantie dépend du montant emprunté, qui l'inclut lui-même. */
export const empruntPour = (besoin: number, f: FraisBancaires) => (besoin > 0 ? (besoin + f.dossier) / (1 - f.garantiePct / 100) : 0)

/** Ce qu'un prêt et un apport laissent pour l'achat, une fois la garantie et le dossier payés. */
export const enveloppeAchat = (capital: number, apport: number, f: FraisBancaires) =>
  apport + Math.max(0, capital - pct(capital, f.garantiePct) - f.dossier)

/* ---------- Frais de notaire ---------- */

export interface NotaireOptions {
  dept: string
  neuf: boolean
  primo: boolean
  /** Meubles déduits du prix (cuisine équipée, électroménager). */
  mobilier: number
}

export function tauxDepartement(dept: string, primo: boolean) {
  const taux = DMTO.exceptions[dept] ?? DMTO.tauxCourant
  return primo ? Math.min(taux, DMTO.premierePropriete[dept] ?? DMTO.plafondPrimo) : taux
}

export function emoluments(prix: number, bareme = EMOLUMENTS) {
  let bas = 0
  let total = 0
  for (const t of bareme) {
    if (prix <= bas) break
    total += pct(Math.min(prix, t.jusqua) - bas, t.taux)
    bas = t.jusqua
  }
  return total
}

export function fraisNotaire(prix: number, o: NotaireOptions) {
  if (prix <= 0) return { taxes: 0, notaireHT: 0, notaire: 0, debours: 0, total: 0, tauxTaxes: 0 }
  const net = Math.max(0, prix - o.mobilier)
  const assiette = o.neuf ? net / (1 + TVA / 100) : net
  const tauxTaxes = o.neuf
    ? DMTO.neuf
    : tauxDepartement(o.dept, o.primo) * (1 + DMTO.fraisAssiette / 100) + DMTO.taxeCommunale
  const taxes = pct(assiette, tauxTaxes)
  const notaireHT = emoluments(assiette) + FORMALITES_HT
  const notaire = notaireHT * (1 + TVA / 100)
  const debours = DEBOURS - FORMALITES_HT * (1 + TVA / 100) + Math.max(CSI.minimum, pct(assiette, CSI.taux))
  return { taxes, notaireHT, notaire, debours, total: taxes + notaire + debours, tauxTaxes }
}

/** Prix d'achat maximal une fois les frais de notaire payés avec la même enveloppe. */
export function prixMaximum(enveloppe: number, o: NotaireOptions) {
  let bas = 0
  let haut = Math.max(0, enveloppe)
  for (let i = 0; i < 50; i++) {
    const milieu = (bas + haut) / 2
    if (milieu + fraisNotaire(milieu, o).total > enveloppe) haut = milieu
    else bas = milieu
  }
  return bas
}

/* ---------- Budget total ---------- */

export interface BudgetEntree extends NotaireOptions, FraisBancaires {
  prix: number
  honorairesPct: number
  chargeAcquereur: boolean
  travaux: number
  apport: number
}

export function budgetTotal(e: BudgetEntree) {
  const v = netVendeur(e.prix, e.honorairesPct, e.chargeAcquereur)
  const honoraires = e.chargeAcquereur ? v.honoraires : 0
  const notaire = fraisNotaire(v.prixActe, e).total
  const horsCredit = v.prixActe + honoraires + notaire + e.travaux
  const emprunt = empruntPour(horsCredit - e.apport, e)
  const garantie = pct(emprunt, e.garantiePct)
  const dossier = emprunt > 0 ? e.dossier : 0
  return { bien: v.prixActe, honoraires, notaire, travaux: e.travaux, garantie, dossier, emprunt, total: horsCredit + garantie + dossier }
}

/* ---------- Négociation ---------- */

export function ecartNegociation(prixA: number, prixB: number, apport: number, taux: number, annees: number, assurance: number) {
  const a = mensualite(Math.max(0, prixA - apport), taux, annees, assurance).total
  const b = mensualite(Math.max(0, prixB - apport), taux, annees, assurance).total
  return { a, b, parMois: Math.abs(a - b), parJour: (Math.abs(a - b) * 12) / 365, ecart: Math.abs(prixA - prixB) }
}

/* ---------- Investissement locatif ---------- */

export interface LocatifEntree extends NotaireOptions {
  prix: number
  travaux: number
  loyer: number
  /** Mois sans locataire, par an. */
  vacance: number
  /** Charges non récupérables, assurance et entretien, par an. */
  charges: number
  fonciere: number
  gestionPct: number
  apport: number
  taux: number
  annees: number
  assurance: number
}

export function rentabilite(e: LocatifEntree) {
  const investi = e.prix + fraisNotaire(e.prix, e).total + e.travaux
  const loyers = e.loyer * 12
  const vacance = e.loyer * e.vacance
  const gestion = pct(loyers - vacance, e.gestionPct)
  const net = loyers - vacance - gestion - e.charges - e.fonciere
  const credit = mensualite(Math.max(0, investi - e.apport), e.taux, e.annees, e.assurance).total
  return {
    investi,
    brute: e.prix > 0 ? (loyers / e.prix) * 100 : 0,
    nette: investi > 0 ? (net / investi) * 100 : 0,
    mois: { loyer: e.loyer, vacance: vacance / 12, gestion: gestion / 12, charges: e.charges / 12, fonciere: e.fonciere / 12, credit },
    cashflow: net / 12 - credit,
  }
}

/* ---------- Commission du mandataire ---------- */

export function commissionNette(e: {
  honorairesTTC: number
  partPct: number
  /** Taux de cotisations sociales, hors formation professionnelle. */
  cotisationsPct: number
  frais: number
  versementLiberatoire: boolean
  /** Tranche marginale, utilisée sans versement libératoire. */
  tmi: number
  ventes: number
}) {
  const tva = e.honorairesTTC - e.honorairesTTC / (1 + TVA / 100)
  const ht = e.honorairesTTC - tva
  const commission = pct(ht, e.partPct)
  const cotisations = pct(commission, e.cotisationsPct)
  const formation = pct(commission, MICRO.formation)
  const impot = e.versementLiberatoire
    ? pct(commission, MICRO.versementLiberatoire)
    : pct(commission * (1 - MICRO.abattement / 100), e.tmi)
  const net = commission - cotisations - formation - impot - e.frais
  return { tva, reseau: ht - commission, commission, cotisations, formation, impot, frais: e.frais, net, caAnnuel: commission * e.ventes, netAnnuel: net * e.ventes }
}
