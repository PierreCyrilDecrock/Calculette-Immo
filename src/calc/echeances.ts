import type { CleSource } from './sources'

/** Une date sans heure, au format AAAA-MM-JJ : deux dates se comparent comme du texte. */
export type Jour = string

export interface Bareme {
  id: string
  nom: string
  valeur: string
  periode: string
  /** Premier jour où ce barème doit être contrôlé, parce qu'un nouveau peut être paru. */
  aRevoirLe: Jour
  source: CleSource
}

/**
 * Règles officielles suivies par l'application, et date à laquelle les contrôler.
 * À mettre à jour en même temps que baremes.ts.
 */
export const BAREMES: Bareme[] = [
  { id: 'renovation', nom: "MaPrimeRénov'", valeur: 'Plafonds de ressources 2026', periode: 'Depuis le 1er janvier 2026', aRevoirLe: '2027-01-01', source: 'maPrimeRenov' },
  { id: 'cotisations', nom: 'Cotisations BNC', valeur: '25,6 % et 0,2 % de formation', periode: 'Depuis le 1er janvier 2026', aRevoirLe: '2027-01-01', source: 'cotisations' },
  { id: 'loyers', nom: 'Impôt sur les loyers', valeur: 'Prélèvements sociaux : 17,2 % et 18,6 %', periode: 'Revenus de 2026', aRevoirLe: '2027-01-01', source: 'prelevementsSociaux' },
  { id: 'droits', nom: 'Droits de mutation', valeur: '5 % dans la plupart des départements', periode: 'Depuis le 1er juin 2026', aRevoirLe: '2027-06-01', source: 'droits' },
  { id: 'effort', nom: 'Endettement', valeur: '35 % des revenus, sur 25 ans', periode: 'Vérifié en décembre 2026', aRevoirLe: '2027-12-01', source: 'effort' },
  { id: 'plus-value', nom: 'Plus-value', valeur: '19 % et 17,2 %', periode: 'Règles 2026, maintenues en 2027', aRevoirLe: '2028-01-01', source: 'impotPV' },
  { id: 'ptz', nom: 'Prêt à taux zéro', valeur: 'Zones A, B1, B2 et C', periode: "Jusqu'au 31 décembre 2027", aRevoirLe: '2028-01-01', source: 'ptzMontant' },
  { id: 'notaire', nom: 'Tarif du notaire', valeur: 'Quatre tranches, de 3,870 % à 0,799 %', periode: "Jusqu'au 29 février 2028", aRevoirLe: '2028-03-01', source: 'emoluments' },
]

/** Le baromètre des taux paraît chaque mois : un relevé vaut jusqu'à la fin de son mois. */
export function finDuReleve(releve: Jour): Jour {
  const [a, m] = releve.split('-').map(Number)
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`
}

export const aRevoir = (echeance: Jour, aujourdhui: Jour) => aujourdhui >= echeance
