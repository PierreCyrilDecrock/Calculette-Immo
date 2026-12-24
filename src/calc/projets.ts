import {
  CSI, DEBOURS, DECILES, DMTO, EMOLUMENTS_PARTAGE, HCSF, IRA, LOYERS, MICRO, NUITS_RESIDENCE_PRINCIPALE, PARTAGE, PLUS_VALUE, PTZ, RENOVATION,
  RENTE_IMPOSABLE, SURVIE, TVA, VALEUR_VERTE, DPE, type Dpe, type Menage, type Zone,
} from './baremes'
import { amortissement, capaciteEmprunt, commissionNette, emoluments, empruntPour, enveloppeAchat, fraisNotaire, mensualite, plusValue, prixMaximum, venteImposable, type FraisBancaires, type NotaireOptions, type PlusValueEntree } from './moteurs'

const pct = (base: number, taux: number) => (base * taux) / 100
const somme = (l: number[]) => l.reduce((a, b) => a + b, 0)

/* ---------- Estimation au m² ---------- */

export interface Vente { prix: number; surface: number }

/** Part du prix médian des ventes comparables, puis applique les ajustements, qui s'additionnent. */
export function estimation(surface: number, ventes: Vente[], ajustements: number[]) {
  const m2 = ventes.map((v) => v.prix / v.surface).sort((a, b) => a - b)
  const milieu = Math.floor(m2.length / 2)
  const median = m2.length % 2 ? m2[milieu] : (m2[milieu - 1] + m2[milieu]) / 2
  const ajustement = Math.max(-70, somme(ajustements))
  const coef = 1 + ajustement / 100
  const base = median * surface
  const valeur = base * coef
  // Des ventes très proches ne rendent pas l'estimation certaine : 3 % de marge au minimum.
  const bas = Math.min(m2[0] * surface * coef, valeur * 0.97)
  const haut = Math.max(m2.at(-1)! * surface * coef, valeur * 1.03)
  return { m2, median, base, ajustement, valeur, bas, haut, prixM2: median * coef }
}

/* ---------- Impact du prix affiché ---------- */

/** Part des ménages (en %) dont le revenu annuel atteint ce montant. */
export function partMenages(revenuAnnuel: number, menage: Menage) {
  const d = DECILES[menage]
  if (revenuAnnuel <= 0) return 100
  if (revenuAnnuel >= d[8]) {
    // Au-delà du dernier décile publié : loi de Pareto calée sur les deux derniers.
    return 10 * Math.pow(d[8] / revenuAnnuel, Math.LN2 / Math.log(d[8] / d[7]))
  }
  const i = d.findIndex((v) => revenuAnnuel < v)
  const bas = i ? d[i - 1] : 0
  return 100 - 10 * (i + (revenuAnnuel - bas) / (d[i] - bas))
}

export interface FinancementEntree { apport: number; taux: number; annees: number; assurance: number; notaire: NotaireOptions }

/** Revenu mensuel qu'il faut pour acheter à ce prix, à 35 % d'effort. */
export function revenuNecessaire(prix: number, e: FinancementEntree) {
  const emprunt = Math.max(0, prix + fraisNotaire(prix, e.notaire).total - e.apport)
  return mensualite(emprunt, e.taux, e.annees, e.assurance).total / (HCSF.effortMax / 100)
}

export function impactPrix(affiche: number, compare: number, menage: Menage, e: FinancementEntree) {
  const a = revenuNecessaire(affiche, e)
  const b = revenuNecessaire(compare, e)
  const partA = partMenages(a * 12, menage)
  const partB = partMenages(b * 12, menage)
  return { revenuA: a, revenuB: b, partA, partB, variation: (partB / partA - 1) * 100 }
}

/* ---------- Solde après vente ---------- */

export function indemniteAnticipee(capital: number, taux: number) {
  return Math.min(pct(capital, IRA.pctCapital), (pct(capital, taux) / 12) * IRA.moisInterets)
}

export function soldeVente(e: {
  prix: number
  honoraires: number
  chargeAcquereur: boolean
  capitalDu: number
  tauxPret: number
  exonereIndemnite: boolean
  autresFrais: number
  /** Diagnostics payés par le vendeur : ils réduisent aussi la plus-value. */
  diagnostics: number
  plusValue: Omit<PlusValueEntree, 'prixVente' | 'fraisVente'>
}) {
  const honoraires = pct(e.prix, e.honoraires)
  const indemnite = e.exonereIndemnite ? 0 : indemniteAnticipee(e.capitalDu, e.tauxPret)
  const impot = plusValue({
    ...e.plusValue,
    ...venteImposable(e.prix, e.honoraires, e.chargeAcquereur, e.diagnostics),
  }).total
  const net = e.prix - honoraires
  return { honoraires, net, indemnite, impot, solde: net - e.capitalDu - indemnite - impot - e.diagnostics - e.autresFrais }
}

/* ---------- Acheter ou louer ---------- */

export interface AcheterLouerEntree extends FraisBancaires {
  prix: number
  notaire: NotaireOptions
  apport: number
  taux: number
  annees: number
  assurance: number
  loyer: number
  /** Évolutions et rendement, en % par an. */
  evolutionPrix: number
  evolutionLoyer: number
  placement: number
  /** Taxe foncière, copropriété et entretien, par an, propres au propriétaire. */
  charges: number
  /** En % par an. */
  evolutionCharges: number
  fraisRevente: number
}

/** Le locataire place son apport et, chaque mois, l'écart avec les dépenses du propriétaire. */
export function acheterOuLouer(e: AcheterLouerEntree, horizon = 30) {
  const cout = e.prix + fraisNotaire(e.prix, e.notaire).total
  const apport = Math.min(e.apport, cout)
  const emprunt = empruntPour(cout - apport, e)
  const mois = mensualite(emprunt, e.taux, e.annees, e.assurance)
  const restes = amortissement(emprunt, e.taux, e.annees, e.assurance).map((l) => l.restant)
  const r = Math.pow(1 + e.placement / 100, 1 / 12) - 1
  let epargne = apport
  const ecarts = [e.prix * (1 - e.fraisRevente / 100) - emprunt - apport]
  for (let a = 1; a <= horizon; a++) {
    const loyer = e.loyer * Math.pow(1 + e.evolutionLoyer / 100, a - 1)
    const proprietaire = (a <= e.annees ? mois.total : 0) + (e.charges / 12) * Math.pow(1 + e.evolutionCharges / 100, a - 1)
    for (let k = 0; k < 12; k++) epargne = epargne * (1 + r) + proprietaire - loyer
    const valeur = e.prix * Math.pow(1 + e.evolutionPrix / 100, a) * (1 - e.fraisRevente / 100)
    ecarts.push(valeur - (restes[a - 1] ?? 0) - epargne)
  }
  const annee = ecarts.findIndex((v, i) => i > 0 && v >= 0)
  return { emprunt, mensualite: mois.total, ecarts, annee: annee < 0 ? null : annee }
}

/* ---------- Prêt à taux zéro ---------- */

export type LogementPTZ = keyof typeof PTZ.quotites

export function pretTauxZero(e: {
  revenuFiscal: number
  personnes: number
  zone: Zone
  logement: LogementPTZ
  prix: number
  travaux: number
  /** Total à emprunter, tous prêts confondus. */
  aEmprunter: number
}) {
  const travaux = e.logement === 'ancien' ? e.travaux : 0
  const cout = e.prix + travaux
  const n = Math.max(1, Math.round(e.personnes))
  const seuils = PTZ.tranches[e.zone]
  const plafondRessources = seuils[3] * PTZ.coefPlafond[Math.min(n, 8) - 1]
  const coef = PTZ.coefFamilial[Math.min(n, 5) - 1]
  const plafondCout = PTZ.coutUnePersonne[e.zone] * coef
  const revenuRetenu = Math.max(e.revenuFiscal, cout / 9)
  const refus: 'zone' | 'travaux' | 'revenus' | null =
    e.logement === 'ancien' && !PTZ.zonesAncien.includes(e.zone) ? 'zone'
    : e.logement === 'ancien' && travaux < pct(cout, PTZ.travauxMin) ? 'travaux'
    : revenuRetenu > plafondRessources ? 'revenus'
    : null
  const rang = seuils.findIndex((s) => revenuRetenu / coef <= s)
  const tranche = rang < 0 ? 3 : rang
  const quotite = PTZ.quotites[e.logement][tranche]
  const [duree, differe] = PTZ.durees[tranche]
  // Le PTZ ne dépasse pas les autres prêts ; la première tranche va jusqu'à 125 % de leur montant.
  const limiteAutres = Math.max(0, e.aEmprunter) * (tranche === 0 ? 1.25 / 2.25 : 0.5)
  const theorique = pct(Math.min(cout, plafondCout), quotite)
  return {
    cout, revenuRetenu, plafondRessources, plafondCout, tranche: tranche + 1, quotite, duree, differe, refus,
    limite: limiteAutres < theorique, montant: refus ? 0 : Math.min(theorique, limiteAutres),
  }
}

/* ---------- Effet d'une variation de taux ---------- */

export function budgetSelonTaux(e: FraisBancaires & { revenus: number; credits: number; apport: number; taux: number; annees: number; assurance: number; notaire: NotaireOptions }) {
  const c = capaciteEmprunt(e.revenus, e.credits, e.taux, e.annees, e.assurance)
  return { ...c, prix: prixMaximum(enveloppeAchat(c.capital, e.apport, e), e.notaire) }
}

/* ---------- Prêt relais ---------- */

export function pretRelais(e: {
  valeur: number
  honoraires: number
  capitalDu: number
  mensualiteActuelle: number
  quotite: number
  tauxRelais: number
  mois: number
  /** Franchise totale : les intérêts sont payés en une fois, à la vente. */
  franchiseTotale: boolean
  prixNouveau: number
  notaire: NotaireOptions
  apport: number
  taux: number
  annees: number
  assurance: number
}) {
  const cout = e.prixNouveau + fraisNotaire(e.prixNouveau, e.notaire).total
  const besoin = Math.max(0, cout - e.apport)
  const relaisMax = Math.max(0, pct(e.valeur, e.quotite) - e.capitalDu)
  const relais = Math.min(relaisMax, besoin)
  const nouveauPret = besoin - relais
  const interetsMois = pct(relais, e.tauxRelais) / 12
  const relaisMois = pct(relais, e.assurance) / 12 + (e.franchiseTotale ? 0 : interetsMois)
  const interetsVente = e.franchiseTotale ? relais * (Math.pow(1 + e.tauxRelais / 1200, e.mois) - 1) : 0
  const nouveauMois = mensualite(nouveauPret, e.taux, e.annees, e.assurance).total
  const net = e.valeur * (1 - e.honoraires / 100)
  return {
    cout, relaisMax, relais, nouveauPret, relaisMois, nouveauMois, interetsVente,
    transition: nouveauMois + relaisMois + e.mensualiteActuelle,
    /** Ce que la vente laisse, une fois le prêt en cours et le relais remboursés. */
    resteApresVente: net - e.capitalDu - relais - interetsVente,
    /** Prix de vente affiché sous lequel la vente ne rembourse plus les prêts. */
    prixPlancher: (e.capitalDu + relais + interetsVente) / (1 - e.honoraires / 100),
  }
}

/* ---------- Travaux et DPE ---------- */

/** Rang du profil MaPrimeRénov', de 0 (très modestes) à 3 (supérieurs). */
export function profilRenovation(revenuFiscal: number, personnes: number, idf: boolean) {
  const n = Math.max(1, Math.round(personnes))
  const rang = RENOVATION.plafonds[idf ? 'idf' : 'regions'].findIndex((l) => revenuFiscal <= l[Math.min(n, 5) - 1] + Math.max(0, n - 5) * l[5])
  return rang < 0 ? 3 : rang
}

export function travauxDpe(e: {
  prix: number
  travauxHT: number
  actuel: Dpe
  vise: Dpe
  type: 'maison' | 'appartement'
  revenuFiscal: number
  personnes: number
  idf: boolean
}) {
  const gain = DPE.indexOf(e.actuel) - DPE.indexOf(e.vise)
  const profil = profilRenovation(e.revenuFiscal, e.personnes, e.idf)
  const eligible = RENOVATION.classes.includes(e.actuel) && gain >= 2
  const plafond = gain >= 3 ? RENOVATION.plafondTroisClasses : RENOVATION.plafondDeuxClasses
  const ttc = e.travauxHT * (1 + RENOVATION.tva / 100)
  const aide = eligible ? pct(Math.min(e.travauxHT, plafond), RENOVATION.taux[profil]) : 0
  const v = VALEUR_VERTE[e.type]
  const apres = (e.prix * (1 + v[e.vise] / 100)) / (1 + v[e.actuel] / 100)
  return { gain, profil, eligible, plafond, ttc, aide, reste: ttc - aide, valeurApres: apres, plusValeur: apres - e.prix }
}

/* ---------- Comparatif fiscal ---------- */

export type Regime = 'microFoncier' | 'reelFoncier' | 'microBic' | 'reelBic' | 'sci'

export interface FiscalEntree {
  prix: number
  frais: number
  travaux: number
  meubles: number
  /** Loyers encaissés sur un an. */
  loyers: number
  /** Supplément de loyer d'une location meublée, en %. */
  supplementMeuble: number
  charges: number
  comptabilite: number
  emprunt: number
  taux: number
  annees: number
  assurance: number
  tmi: number
  distribuer: boolean
}

const impotSocietes = (b: number) =>
  pct(Math.min(b, LOYERS.is.seuil), LOYERS.is.reduit) + pct(Math.max(0, b - LOYERS.is.seuil), LOYERS.is.normal)

/** Impôt cumulé de chaque régime sur la période, et ce qu'il laisse chaque année avant remboursement du crédit. */
export function comparatifFiscal(e: FiscalEntree, periode = 10) {
  const am = LOYERS.amortissement
  const tableau = amortissement(e.emprunt, e.taux, e.annees, e.assurance)
  const credit = (a: number) => (tableau[a] ? tableau[a].interets + tableau[a].assurance : 0)
  const loyersMeubles = e.loyers * (1 + e.supplementMeuble / 100)
  const amortir = (a: number, meubles: number) =>
    (pct(e.prix, 100 - am.terrain) + e.frais) / am.immeuble
    + (a < am.travaux ? e.travaux / am.travaux : 0)
    + (a < am.meubles ? meubles / am.meubles : 0)
  const foncier = e.tmi + LOYERS.sociauxFoncier
  const bic = e.tmi + LOYERS.sociauxBic

  let reelFoncier = 0
  let reelBic = 0
  let sci = 0
  let dividendesNets = 0
  // Déficits en attente, du plus ancien au plus récent ; ils se perdent après dix ans.
  const deficitsFonciers: number[] = []
  const deficitsBic: number[] = []
  const imputer = (deficits: number[], a: number, benefice: number) => {
    let reste = benefice
    for (let k = Math.max(0, a - LOYERS.reportAnnees); k < a; k++) {
      const pris = Math.min(deficits[k], reste)
      deficits[k] -= pris
      reste -= pris
    }
    return reste
  }
  let amortEnAttente = 0
  let deficitSci = 0

  for (let a = 0; a < periode; a++) {
    const charges = e.charges + e.comptabilite
    // Location nue au réel : les travaux d'entretien et d'amélioration se déduisent l'année où ils sont payés.
    const horsInterets = charges + (a === 0 ? e.travaux : 0)
    const r = e.loyers - horsInterets - credit(a)
    if (r >= 0) {
      deficitsFonciers[a] = 0
      reelFoncier += pct(imputer(deficitsFonciers, a, r), foncier)
    } else {
      const deInterets = Math.max(0, credit(a) - e.loyers)
      const imputable = Math.min(-r - deInterets, LOYERS.deficitImputable)
      deficitsFonciers[a] = -r - imputable
      reelFoncier -= pct(imputable, e.tmi)
    }
    // Meublé au réel : l'amortissement ne crée pas de déficit et se reporte sans limite.
    const m = loyersMeubles - charges - credit(a)
    amortEnAttente += amortir(a, e.meubles)
    if (m >= 0) {
      deficitsBic[a] = 0
      const apresAmort = Math.max(0, m - amortEnAttente)
      amortEnAttente -= m - apresAmort
      reelBic += pct(imputer(deficitsBic, a, apresAmort), bic)
    } else deficitsBic[a] = -m
    // SCI à l'impôt sur les sociétés, en location nue.
    const s = e.loyers - charges - credit(a) - amortir(a, 0) - deficitSci
    deficitSci = Math.max(0, -s)
    const is = impotSocietes(Math.max(0, s))
    // Seul un bénéfice comptable peut être versé aux associés : sans lui, l'argent reste dans la société.
    const dividende = e.distribuer ? Math.max(0, s) - is : 0
    sci += is + pct(dividende, LOYERS.dividendes)
    dividendesNets += pct(dividende, 100 - LOYERS.dividendes)
  }

  /** `enPoche` est ce qui arrive sur le compte du bailleur ; seule la société garde une part du net. */
  const an = (total: number, loyers: number, frais: number) => {
    const net = loyers - e.charges - frais - total / periode
    return { impot: total / periode, net, enPoche: net }
  }
  const meubles = e.meubles / periode
  const mf = LOYERS.microFoncier
  const mb = LOYERS.microBic
  return {
    microFoncier: e.loyers <= mf.plafond ? an(pct(pct(e.loyers, 100 - mf.abattement), foncier) * periode, e.loyers, 0) : null,
    reelFoncier: an(reelFoncier, e.loyers, e.comptabilite),
    microBic: loyersMeubles <= mb.plafond ? an(pct(pct(loyersMeubles, 100 - mb.abattement), bic) * periode, loyersMeubles, meubles) : null,
    reelBic: an(reelBic, loyersMeubles, e.comptabilite + meubles),
    sci: { ...an(sci, e.loyers, e.comptabilite), enPoche: dividendesNets / periode },
  } satisfies Record<Regime, { impot: number; net: number; enPoche: number } | null>
}

/* ---------- Courte durée ou location classique ---------- */

export function courteDuree(e: {
  nuitee: number
  occupation: number
  sejour: number
  menage: number
  commission: number
  charges: number
  conciergerie: number
  residencePrincipale: boolean
  loyer: number
  vacance: number
}) {
  const plafond = e.residencePrincipale ? NUITS_RESIDENCE_PRINCIPALE : 365
  const nuits = Math.min(plafond, pct(365, e.occupation))
  const parNuit = e.nuitee * (1 - (e.commission + e.conciergerie) / 100) - e.menage / e.sejour
  const net = nuits * parNuit - e.charges * 12
  const classique = e.loyer * (12 - e.vacance)
  const seuil = parNuit > 0 ? (classique + e.charges * 12) / parNuit : Infinity
  return {
    nuits, recettes: nuits * e.nuitee, commission: pct(nuits * e.nuitee, e.commission + e.conciergerie), menage: (nuits / e.sejour) * e.menage,
    net, classique, ecartMois: (net - classique) / 12,
    /** Taux d'occupation à partir duquel la courte durée l'emporte, ou null s'il est hors d'atteinte. */
    occupationSeuil: seuil <= plafond ? (seuil / 365) * 100 : null,
  }
}

/* ---------- Achat-revente avec travaux ---------- */

export type TvaRevente = 'exoneree' | 'marge' | 'totale'

export interface AchatReventeEntree {
  achat: number
  dept: string
  /** Marchand de biens : droits réduits contre engagement de revendre sous cinq ans. */
  marchand: boolean
  tvaRevente: TvaRevente
  travauxHT: number
  tvaTravaux: number
  revente: number
  honoraires: number
  mois: number
  apport: number
  taux: number
  /** Taxe foncière, assurance, énergie, copropriété, par mois. */
  chargesMois: number
}

export function achatRevente(e: AchatReventeEntree) {
  const tvaRevente = e.marchand ? e.tvaRevente : 'exoneree'
  const plein = fraisNotaire(e.achat, { dept: e.dept, neuf: false, primo: false, mobilier: 0 })
  // Droits réduits à 0,715 %, calculés sur le prix d'achat.
  const notaire = e.marchand && e.achat > 0
    ? pct(e.achat, DMTO.neuf) + emoluments(e.achat) * (1 + TVA / 100) + DEBOURS + Math.max(CSI.minimum, pct(e.achat, CSI.taux))
    : plein.total
  const recupere = tvaRevente !== 'exoneree'
  const travaux = e.travauxHT * (1 + (recupere ? 0 : e.tvaTravaux) / 100)
  const honoraires = pct(e.revente, e.honoraires) / (recupere ? 1 + TVA / 100 : 1)
  const portage = e.chargesMois * e.mois
  const interets = pct(Math.max(0, e.achat + notaire + travaux - e.apport), e.taux) * (e.mois / 12)
  const baseTva = tvaRevente === 'marge' ? Math.max(0, e.revente - e.achat) : tvaRevente === 'totale' ? e.revente : 0
  const tva = baseTva - baseTva / (1 + TVA / 100)
  const impot = e.marchand ? 0 : plusValue({
    prixVente: e.revente, fraisVente: honoraires, prixAchat: e.achat, annees: 0, cedants: 1, residencePrincipale: false,
    fraisAcquisition: Math.max(notaire, pct(e.achat, PLUS_VALUE.forfaitAcquisition)), travaux,
  }).total
  const depenses = e.achat + notaire + travaux + honoraires + portage + interets + tva + impot
  const marge = e.revente - depenses
  return { notaire, travaux, honoraires, portage, interets, tva, impot, marge, margePct: e.revente > 0 ? (marge / e.revente) * 100 : 0 }
}

/** Prix d'achat le plus haut qui laisse la marge visée, en % du prix de revente. */
export function achatMaximum(e: AchatReventeEntree, margePct: number) {
  let bas = 0
  let haut = e.revente
  for (let i = 0; i < 50; i++) {
    const milieu = (bas + haut) / 2
    if (achatRevente({ ...e, achat: milieu }).margePct >= margePct) bas = milieu
    else haut = milieu
  }
  return bas
}

/* ---------- Viager ---------- */

export type Sexe = keyof typeof SURVIE

/** Années restant à vivre, en moyenne ; pour deux personnes, jusqu'au second décès. */
export function esperanceVie(tetes: { sexe: Sexe; age: number }[]) {
  const probas = (k: number) => tetes.map(({ sexe, age }) => {
    const s = SURVIE[sexe]
    const i = Math.round(age) - 60
    // Après 99 ans, dernier âge publié, la mortalité observée est d'environ un tiers par an.
    const a99 = s.length - 1
    return (i + k <= a99 ? s[i + k] : s[a99] * Math.pow(0.65, i + k - a99)) / s[i]
  })
  let total = 0
  for (let k = 1; k <= 70; k++) total += 1 - probas(k).reduce((p, x) => p * (1 - x), 1)
  return total
}

export function viager(e: { valeur: number; loyer: number; occupe: boolean; bouquetPct: number; tauxTechnique: number; tetes: { sexe: Sexe; age: number }[] }) {
  const annees = esperanceVie(e.tetes)
  /** Capital équivalent à 1 € versé chaque mois pendant cette durée. */
  const coef = 1 / mensualite(1, e.tauxTechnique, annees, 0).horsAssurance
  const occupation = e.occupe ? Math.min(e.valeur * 0.9, e.loyer * coef) : 0
  const valeurOccupee = e.valeur - occupation
  const bouquet = pct(valeurOccupee, e.bouquetPct)
  const rente = (valeurOccupee - bouquet) / coef
  const age = Math.max(...e.tetes.map((t) => t.age))
  const imposable = RENTE_IMPOSABLE.find(([seuil]) => age >= seuil)![1]
  return { annees, occupation, valeurOccupee, decote: e.valeur > 0 ? (occupation / e.valeur) * 100 : 0, bouquet, capitalRente: valeurOccupee - bouquet, rente, imposable, totalVerse: bouquet + rente * 12 * annees }
}

/* ---------- Rachat de soulte ---------- */

export function emolumentsPartage(actifBrut: number) {
  return emoluments(actifBrut, EMOLUMENTS_PARTAGE)
}

export function rachatSoulte(e: { valeur: number; capitalDu: number; partSortant: number; separation: boolean; apport: number }) {
  const net = Math.max(0, e.valeur - e.capitalDu)
  const soulte = pct(net, e.partSortant)
  const droit = pct(net, e.separation ? PARTAGE.separation : PARTAGE.autre)
  const notaire = emolumentsPartage(e.valeur) * (1 + TVA / 100)
  const formalites = DEBOURS + Math.max(CSI.minimum, pct(e.valeur, CSI.taux))
  const total = soulte + e.capitalDu + droit + notaire + formalites
  return { net, soulte, partConservee: net - soulte, droit, notaire, formalites, frais: droit + notaire + formalites, total, emprunt: Math.max(0, total - e.apport) }
}

/* ---------- Objectif annuel ---------- */

export function objectifAnnuel(e: {
  revenuVise: number
  fraisFixes: number
  /** Mandats vendus sur cent signés, et mandats signés sur cent estimations. */
  mandatsVendus: number
  estimationsGagnees: number
  visitesParVente: number
  commission: Omit<Parameters<typeof commissionNette>[0], 'ventes'>
}) {
  const parVente = commissionNette({ ...e.commission, ventes: 1 })
  if (parVente.net <= 0) return null
  // La tolérance évite qu'un arrondi de calcul n'ajoute une vente de trop.
  const plafond = (n: number) => Math.ceil(n - 1e-9)
  const ventes = plafond((e.revenuVise + e.fraisFixes) / parVente.net)
  const mandats = plafond(ventes / (e.mandatsVendus / 100))
  return {
    netParVente: parVente.net, ventes, mandats,
    estimations: plafond(mandats / (e.estimationsGagnees / 100)),
    visites: Math.round(ventes * e.visitesParVente),
    caAnnuel: ventes * parVente.commission,
    netAnnuel: ventes * parVente.net - e.fraisFixes,
    depassePlafond: ventes * parVente.commission > MICRO.plafondCA,
  }
}
