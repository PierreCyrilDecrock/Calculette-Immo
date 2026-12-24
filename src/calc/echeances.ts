import { VERIFIE_JOUR } from './baremes'
import { SOURCES, type CleSource, type Source } from './sources'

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
  /** Autres sources qui changent en même temps que ce barème. */
  avec?: CleSource[]
}

/**
 * Règles officielles suivies par l'application, et date à laquelle les contrôler.
 * À mettre à jour en même temps que baremes.ts.
 */
export const BAREMES: Bareme[] = [
  { id: 'renovation', nom: "MaPrimeRénov'", valeur: 'Plafonds de ressources 2026', periode: 'Depuis le 1er janvier 2026', aRevoirLe: '2027-01-01', source: 'maPrimeRenov' },
  { id: 'cotisations', nom: 'Cotisations BNC', valeur: '25,6 % et 0,2 % de formation', periode: 'Depuis le 1er janvier 2026', aRevoirLe: '2027-01-01', source: 'cotisations', avec: ['formation', 'impotMicro', 'plafondMicro', 'seuilTVA'] },
  { id: 'loyers', nom: 'Impôt sur les loyers', valeur: 'Prélèvements sociaux : 17,2 % et 18,6 %', periode: 'Revenus de 2026', aRevoirLe: '2027-01-01', source: 'prelevementsSociaux', avec: ['locationNue', 'locationMeublee', 'societe', 'tourismeFiscal'] },
  { id: 'droits', nom: 'Droits de mutation', valeur: '5 % dans la plupart des départements', periode: 'Depuis le 1er juin 2026', aRevoirLe: '2027-06-01', source: 'droits', avec: ['premierAchat'] },
  { id: 'effort', nom: 'Endettement', valeur: '35 % des revenus, sur 25 ans', periode: 'Vérifié en décembre 2026', aRevoirLe: '2027-12-01', source: 'effort' },
  { id: 'plus-value', nom: 'Plus-value', valeur: '19 % et 17,2 %', periode: 'Règles 2026, maintenues en 2027', aRevoirLe: '2028-01-01', source: 'impotPV', avec: ['forfaitsPV', 'surtaxe', 'exonerations', 'repriseAmortissements'] },
  { id: 'ptz', nom: 'Prêt à taux zéro', valeur: 'Zones A, B1, B2 et C', periode: "Jusqu'au 31 décembre 2027", aRevoirLe: '2028-01-01', source: 'ptzMontant', avec: ['ptzRevenus', 'ptzZone', 'ptzAncien'] },
  { id: 'notaire', nom: 'Tarif du notaire', valeur: 'Quatre tranches, de 3,870 % à 0,799 %', periode: "Jusqu'au 29 février 2028", aRevoirLe: '2028-03-01', source: 'emoluments', avec: ['emolumentsPartage'] },
]

/** Le baromètre des taux paraît chaque mois : après un mois et demi, un relevé date trop. */
export const JOURS_RELEVE = 45
/** Les règles sans échéance connue sont à revérifier au bout d'un an. */
export const JOURS_VERIFICATION = 365

export const ajouterJours = (jour: Jour, n: number): Jour => new Date(Date.parse(jour) + n * 86_400_000).toISOString().slice(0, 10)
export const finDuReleve = (releve: Jour) => ajouterJours(releve, JOURS_RELEVE)
export const finDeVerification = () => ajouterJours(VERIFIE_JOUR, JOURS_VERIFICATION)

export const aRevoir = (echeance: Jour, aujourdhui: Jour) => aujourdhui >= echeance

/** Un taux ou un barème qui date trop, et les sources des résultats touchés. */
export interface Perime {
  id: string
  nom: string
  depuis: Jour
  sources: CleSource[]
}

const suivies = new Set<CleSource>(['tauxCredit', ...BAREMES.flatMap((b) => [b.source, ...(b.avec ?? [])])])
/** Une source sans lien est une hypothèse à régler soi-même : elle ne se périme pas. */
export const AUTRES_SOURCES = (Object.keys(SOURCES) as CleSource[]).filter((c) => !suivies.has(c) && (SOURCES[c] as Source).lien)

export function perimes(releve: Jour, jour: Jour): Perime[] {
  return [
    { id: 'taux', nom: 'Taux du crédit', depuis: finDuReleve(releve), sources: ['tauxCredit'] as CleSource[] },
    ...BAREMES.map((b) => ({ id: b.id, nom: b.nom, depuis: b.aRevoirLe, sources: [b.source, ...(b.avec ?? [])] })),
    { id: 'autres', nom: 'Autres règles et données', depuis: finDeVerification(), sources: AUTRES_SOURCES },
  ].filter((p) => aRevoir(p.depuis, jour))
}

/** Ceux dont dépend un résultat. Un taux de crédit réglé à la main ne vient plus du relevé. */
export const perimesPour = (sources: CleSource[], tauxRegle: boolean, releve: Jour, jour: Jour) =>
  perimes(releve, jour).filter((p) => p.sources.some((c) => sources.includes(c)) && !(p.id === 'taux' && tauxRegle))
