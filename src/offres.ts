import { classerOffres, jugerOffre, seuilReussite, type OffreEntree } from './calc/vente'
import { coutAttente } from './calc/moteurs'
import { banque } from './budget'
import type { Dossier } from './dossier'

export type Rang = 1 | 2 | 3
type ChampOffre = 'Prix' | 'Financement' | 'Apport' | 'Revenus' | 'Credits' | 'Vente' | 'Mois'
/** Le dossier est plat : chaque offre y a ses propres champs, comme « offre2Prix ». */
export const cleOffre = <C extends ChampOffre>(n: Rang, champ: C) => `offre${n}${champ}` as const
export const rangsOffres = (d: Dossier): Rang[] => (d.nbOffres >= 3 ? [1, 2, 3] : [1, 2])
export const clesOffre = (n: Rang): (keyof Dossier)[] =>
  (['Prix', 'Financement', 'Apport', 'Revenus', 'Credits', 'Vente', 'Mois'] as const).map((c) => cleOffre(n, c))

export const depensesDuDossier = (d: Dossier) => ({ interets: d.interets, charges: d.chargesMois, fonciere: d.fonciere })

export const offresDuDossier = (d: Dossier): OffreEntree[] => rangsOffres(d).map((n) => ({
  prix: d[cleOffre(n, 'Prix')], financement: d[cleOffre(n, 'Financement')], apport: d[cleOffre(n, 'Apport')], revenus: d[cleOffre(n, 'Revenus')],
  credits: d[cleOffre(n, 'Credits')], venteLiee: d[cleOffre(n, 'Vente')], mois: d[cleOffre(n, 'Mois')],
}))

/** Les offres jugées, la plus sûre, et celle qui paierait le plus si elle aboutit. */
export function comparer(d: Dossier) {
  const contexte = {
    honoraires: d.honoraires, chargeAcquereur: d.chargeAcquereur, dept: d.dept, taux: d.taux, annees: d.duree, assurance: d.assurance,
    frais: banque(d), depenses: depensesDuDossier(d),
  }
  const offres = offresDuDossier(d).map((o, i) => ({ ...o, nom: `Offre ${i + 1}`, ...jugerOffre(o, contexte) }))
  const sure = offres[classerOffres(offres)[0]]
  const haute = offres.reduce((a, o) => (o.reste > a.reste + 0.5 ? o : a), sure)
  const coutEchec = coutAttente({ prix: sure.prix, evolutionAnnuelle: d.evolution, ...depensesDuDossier(d) }, d.moisPerdus).total
  return { offres, sure, haute, coutEchec, seuil: seuilReussite(haute.reste, sure.reste, coutEchec) }
}
