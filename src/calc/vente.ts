import { HCSF } from './baremes'
import { budgetTotal, coutAttente, mensualite, netVendeur, prixDepuisNet, tauxEffort, type FraisBancaires } from './moteurs'

/* ---------- Dépenses du vendeur ---------- */

/** Ce que le bien coûte tant qu'il n'est pas vendu : intérêts et charges par mois, taxe foncière par an. */
export interface Depenses { interets: number; charges: number; fonciere: number }
export const depensesMois = (e: Depenses) => e.interets + e.charges + e.fonciere / 12
const enMois = (jours: number) => (jours * 12) / 365

/* ---------- Stratégie de prix ---------- */

/** Délai jusqu'à l'accord, et baisse obtenue par l'acheteur sur le dernier prix affiché. */
export interface Rythme { jours: number; negociation: number }

export function scenarioPrix(affiche: number, dernierPrix: number, r: Rythme, honorairesPct: number, d: Depenses) {
  const signe = dernierPrix * (1 - r.negociation / 100)
  const { net, honoraires } = netVendeur(signe, honorairesPct, false)
  const depenses = depensesMois(d) * enMois(r.jours)
  return { affiche, dernierPrix, signe, honoraires, net, jours: r.jours, depenses, final: net - depenses }
}
export type Scenario = ReturnType<typeof scenarioPrix>

export interface StrategieEntree {
  /** Prix du marché, celui du scénario « juste ». */
  prix: number
  /** Écarts avec ce prix, en %, tous deux positifs. */
  ecartHaut: number
  ecartBas: number
  /** Le prix haut est ramené au prix du marché avant de trouver preneur. */
  baisse: boolean
  honoraires: number
  depenses: Depenses
  haut: Rythme
  juste: Rythme
  bas: Rythme
}

export function strategiePrix(e: StrategieEntree) {
  const haut = e.prix * (1 + e.ecartHaut / 100)
  const bas = e.prix * (1 - e.ecartBas / 100)
  const s = (affiche: number, dernier: number, r: Rythme) => scenarioPrix(affiche, dernier, r, e.honoraires, e.depenses)
  return { haut: s(haut, e.baisse ? e.prix : haut, e.haut), juste: s(e.prix, e.prix, e.juste), bas: s(bas, bas, e.bas) }
}

/* ---------- Comparateur d'offres ---------- */

export type Financement = 'comptant' | 'accord' | 'etude' | 'aucun'
export type VenteLiee = 'non' | 'compromis' | 'aVendre'
/** 0 : fragile, 1 : à vérifier, 2 : solide. */
export type Niveau = 0 | 1 | 2

export interface OffreEntree {
  prix: number
  financement: Financement
  apport: number
  /** Revenus nets du foyer par mois ; 0 quand on ne les connaît pas. */
  revenus: number
  credits: number
  venteLiee: VenteLiee
  /** Mois jusqu'à la signature chez le notaire. */
  mois: number
}

export interface OffreContexte {
  honoraires: number
  chargeAcquereur: boolean
  dept: string
  taux: number
  annees: number
  assurance: number
  frais: FraisBancaires
  depenses: Depenses
}

const FINANCEMENT: Record<Financement, Niveau> = { comptant: 2, accord: 2, etude: 1, aucun: 0 }
const VENTE_LIEE: Record<VenteLiee, Niveau> = { non: 2, compromis: 1, aVendre: 0 }
/** Repères de l'application, sans valeur officielle : marge sous la limite des banques, et apport usuel. */
export const REPERES_OFFRE = { effortConfortable: 33, apportUsuel: 10 }

export function jugerOffre(o: OffreEntree, c: OffreContexte) {
  const { net } = netVendeur(o.prix, c.honoraires, c.chargeAcquereur)
  const depenses = depensesMois(c.depenses) * o.mois
  const comptant = o.financement === 'comptant'
  const b = budgetTotal({
    prix: o.prix, honorairesPct: c.honoraires, chargeAcquereur: c.chargeAcquereur, travaux: 0, apport: o.apport,
    dept: c.dept, neuf: false, primo: false, mobilier: 0, ...c.frais,
  })
  const emprunt = comptant ? 0 : b.emprunt
  const mois = mensualite(emprunt, c.taux, c.annees, c.assurance).total
  const effort = comptant ? 0 : o.revenus > 0 ? tauxEffort(mois, o.credits, o.revenus) : null
  const partApport = comptant ? 100 : (o.apport / b.total) * 100
  const criteres: Record<'financement' | 'effort' | 'apport' | 'venteLiee', Niveau> = {
    financement: FINANCEMENT[o.financement],
    effort: effort === null ? 1 : effort <= REPERES_OFFRE.effortConfortable ? 2 : effort <= HCSF.effortMax ? 1 : 0,
    apport: partApport >= REPERES_OFFRE.apportUsuel ? 2 : o.apport >= b.notaire ? 1 : 0,
    venteLiee: VENTE_LIEE[o.venteLiee],
  }
  const niveaux = Object.values(criteres)
  return {
    net, depenses, reste: net - depenses, emprunt, mensualite: mois, effort, partApport, criteres, comptant,
    /** Une vente tient à son point le plus faible : c'est lui qui donne le niveau de l'offre. */
    niveau: Math.min(...niveaux) as Niveau,
    points: niveaux.reduce<number>((a, n) => a + n, 0),
  }
}
export type OffreJugee = ReturnType<typeof jugerOffre>

/** Rangs des offres, de la plus sûre à la moins sûre. À solidité égale : sans prêt d'abord, puis la mieux payée. */
export const classerOffres = (l: OffreJugee[]) =>
  l.map((_, i) => i).sort((a, b) =>
    l[b].niveau - l[a].niveau || l[b].points - l[a].points || Number(l[b].comptant) - Number(l[a].comptant) || l[b].reste - l[a].reste)

/**
 * Chances d'aboutir (en %) à partir desquelles une offre plus haute mais moins sûre vaut mieux que l'offre sûre.
 * Si elle échoue, le vendeur retrouve une offre équivalente à l'offre sûre, après avoir payé le coût de l'échec.
 */
export function seuilReussite(resteRisque: number, resteSur: number, coutEchec: number) {
  if (resteRisque <= resteSur) return null
  const cout = Math.max(0, coutEchec)
  return (cout / (resteRisque - resteSur + cout)) * 100
}

/* ---------- Objections ---------- */

/** Prix de vente qui laisse au vendeur autant qu'une vente au prix de départ avec d'autres honoraires. */
export function compenserHonoraires(prix: number, honorairesPct: number, autrePct: number) {
  const net = netVendeur(prix, autrePct, false).net
  const prixEgal = prixDepuisNet(net, honorairesPct)
  return { net, ecart: (prix * (honorairesPct - autrePct)) / 100, prixEgal, hausse: (prixEgal / prix - 1) * 100 }
}

/** Hausse des prix qui compense juste les dépenses de l'attente, sur la durée puis par an. */
export function hausseNecessaire(prix: number, depenses: Depenses, mois: number) {
  const cout = coutAttente({ prix, evolutionAnnuelle: 0, ...depenses }, mois).total
  const coef = 1 + cout / prix
  return { cout, hausse: (coef - 1) * 100, parAn: (Math.pow(coef, 12 / mois) - 1) * 100 }
}
