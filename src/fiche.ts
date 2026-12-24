import { DEPARTEMENTS, DPE } from './calc/baremes'
import type { CleSource } from './calc/sources'
import { estRecu, EXONERATIONS } from './cession'
import type { Projet } from './donnees'
import type { Dossier } from './dossier'
import { nombre } from './format'
import { cleOffre, rangsOffres } from './offres'
import type { Categorie, Outil } from './tools/type'

type Cles<T> = { [K in keyof Dossier]: Dossier[K] extends T ? K : never }[keyof Dossier]
interface Commun { label: string; aide?: string; info?: CleSource; si?: (d: Dossier) => boolean
  /** La valeur de départ est une hypothèse courante, affichée telle quelle. */
  hypothese?: boolean }
export type Champ = Commun & (
  | { genre: 'nombre'; cle: Cles<number>; unite: string; min: number; limite: number; entier?: boolean }
  | { genre: 'liste'; cle: Cles<string | number | boolean>; options: [string | number | boolean, string][]; deroulant?: boolean }
  | { genre: 'bascule'; cle: Cles<boolean> }
)
export interface Section { titre: string; champs: Champ[] }

const euros = (cle: Cles<number>, label: string, plus: Partial<Commun> & { unite?: string; min?: number } = {}): Champ =>
  ({ genre: 'nombre', cle, label, unite: '€', min: 0, limite: 20_000_000, ...plus })
const taux = (cle: Cles<number>, label: string, plus: Partial<Commun> & { min?: number; limite?: number; unite?: string } = {}): Champ =>
  ({ genre: 'nombre', cle, label, unite: '%', min: 0, limite: 15, ...plus })
const departement: Champ = { genre: 'liste', cle: 'dept', label: 'Département', deroulant: true, options: DEPARTEMENTS.map(([n, nom]) => [n, `${n} · ${nom}`]) }
const typeBien: Champ = { genre: 'liste', cle: 'typeBien', label: 'Type de bien', options: [['appartement', 'Appartement'], ['maison', 'Maison']] }
const credit: Champ[] = [
  { genre: 'nombre', cle: 'duree', label: 'Durée du prêt', unite: 'ans', min: 5, limite: 25, entier: true, hypothese: true },
  taux('taux', 'Taux du crédit', { hypothese: true, info: 'tauxCredit' }),
  taux('assurance', 'Assurance emprunteur', { hypothese: true, limite: 3, unite: '% / an', info: 'assurance' }),
]
const vendBienRecu = (d: Dossier) => vendAvecImpot(d) && estRecu(d)
const vendAvecImpot = (d: Dossier) => !d.residencePrincipale

export const FICHES: Record<Projet, Section[]> = {
  vendre: [
    { titre: 'Le prix', champs: [
      euros('prix', 'Prix affiché', { min: 50_000 }),
      taux('honoraires', 'Honoraires', { limite: 20 }),
      { genre: 'liste', cle: 'chargeAcquereur', label: 'Honoraires payés par', options: [[false, 'le vendeur'], [true, "l'acquéreur"]] },
    ] },
    { titre: 'Le bien', champs: [
      typeBien,
      { genre: 'nombre', cle: 'surface', label: 'Surface', unite: 'm²', min: 9, limite: 1_000 },
      departement,
      { genre: 'liste', cle: 'dpe', label: 'DPE', deroulant: true, options: DPE.map((c) => [c, c]) },
    ] },
    { titre: "L'achat et le crédit", champs: [
      { genre: 'bascule', cle: 'residencePrincipale', label: 'Résidence principale', aide: 'Aucun impôt sur la plus-value', info: 'impotPV' },
      { genre: 'liste', cle: 'origine', label: 'Origine du bien', info: 'forfaitsPV', options: [['achat', 'Achat'], ['heritage', 'Héritage'], ['donation', 'Donation']], si: vendAvecImpot },
      euros('achat', "Prix d'achat", { si: vendAvecImpot, aide: 'Valeur déclarée pour un bien reçu' }),
      euros('fraisAcquisition', 'Droits et frais payés', { si: vendBienRecu, aide: "0 s'il n'y a pas de justificatif" }),
      { genre: 'nombre', cle: 'annees', label: 'Détenu depuis', unite: 'ans', min: 0, limite: 99, entier: true, aide: 'Années complètes', si: vendAvecImpot },
      { genre: 'nombre', cle: 'cedants', label: 'Nombre de vendeurs', unite: '', min: 1, limite: 20, entier: true, hypothese: true, si: vendAvecImpot },
      { genre: 'liste', cle: 'exoneration', label: 'Autre exonération', deroulant: true, hypothese: true, info: 'exonerations', options: Object.entries(EXONERATIONS).map(([v, e]) => [v, e.nom]), si: vendAvecImpot },
      euros('amortissementsDeduits', 'Amortissements déduits', { hypothese: true, info: 'repriseAmortissements', aide: 'Si le bien était loué en meublé au réel', si: vendAvecImpot }),
      euros('capitalDu', 'Reste à rembourser', { aide: '0 si le crédit est soldé' }),
      taux('tauxPret', 'Taux de ce crédit', { si: (d) => d.capitalDu > 0, info: 'indemnite' }),
      euros('autresFrais', 'Mainlevée et autres frais', { hypothese: true }),
    ] },
    { titre: 'Chaque mois', champs: [
      euros('interets', 'Intérêts et assurance', { unite: '€ / mois', aide: 'Sans le capital remboursé' }),
      euros('chargesMois', 'Charges et entretien', { unite: '€ / mois' }),
      euros('fonciere', 'Taxe foncière', { unite: '€ / an' }),
      taux('evolution', 'Évolution des prix', { min: -10, limite: 5, unite: '% / an', hypothese: true, info: 'evolution' }),
    ] },
  ],
  acheter: [
    { titre: 'Le budget', champs: [
      euros('revenus', 'Revenus nets du foyer', { min: 1_000, unite: '€ / mois' }),
      euros('credits', 'Crédits en cours', { unite: '€ / mois' }),
      euros('apport', 'Apport'),
    ] },
    { titre: 'Le bien', champs: [
      euros('prix', 'Prix du bien visé', { min: 50_000 }),
      departement,
      euros('travauxAchat', 'Travaux', { hypothese: true }),
      { genre: 'bascule', cle: 'neuf', label: 'Logement neuf', aide: 'Vendu avec TVA par un promoteur', info: 'neuf' },
      { genre: 'bascule', cle: 'primo', label: 'Premier achat', aide: 'Pas propriétaire de sa résidence principale depuis 2 ans', info: 'premierAchat', si: (d) => !d.neuf },
    ] },
    { titre: 'Le crédit', champs: credit },
    { titre: 'Le foyer', champs: [
      { genre: 'nombre', cle: 'personnes', label: 'Personnes', unite: '', min: 1, limite: 15, entier: true },
      euros('revenuFiscal', 'Revenu fiscal', { unite: '€ / an', aide: "Il figure sur l'avis d'impôt" }),
      { genre: 'liste', cle: 'zone', label: 'Zone du logement', info: 'ptzZone', options: [['A', 'A'], ['B1', 'B1'], ['B2', 'B2'], ['C', 'C']] },
      euros('loyerActuel', 'Loyer actuel', { unite: '€ / mois' }),
    ] },
  ],
  investir: [
    { titre: 'Le bien', champs: [
      euros('prixLoc', "Prix d'achat", { min: 20_000 }),
      euros('travauxLoc', 'Travaux'),
      departement,
    ] },
    { titre: 'La location', champs: [
      euros('loyer', 'Loyer hors charges', { min: 100, unite: '€ / mois' }),
      euros('chargesLoc', 'Charges non récupérables', { unite: '€ / an' }),
      euros('fonciereLoc', 'Taxe foncière', { unite: '€ / an' }),
      { genre: 'nombre', cle: 'vacance', label: 'Mois sans locataire', unite: 'par an', min: 0, limite: 12, hypothese: true },
      taux('gestion', 'Gestion locative', { limite: 30, hypothese: true }),
    ] },
    { titre: 'Le financement', champs: [euros('apportLoc', 'Apport'), ...credit] },
  ],
}

export const visibles = (projet: Projet, d: Dossier) =>
  FICHES[projet].map((s) => ({ ...s, champs: s.champs.filter((c) => !c.si || c.si(d)) }))

/** Une valeur est connue si elle a été saisie, ou si c'est une hypothèse affichée comme telle. */
export const estConnu = (c: Champ, saisi: Partial<Dossier>) => c.hypothese || c.genre === 'bascule' || c.cle in saisi || c.cle === 'chargeAcquereur'

export function valeurChamp(c: Champ, d: Dossier) {
  if (c.genre === 'bascule') return d[c.cle] ? 'Oui' : 'Non'
  if (c.genre === 'liste') return c.options.find(([v]) => v === d[c.cle])?.[1] ?? ''
  return `${nombre(d[c.cle])}\u00a0${c.unite}`.replace(/ \/ /g, '\u00a0/\u00a0').trim()
}

/* ---------- Calculettes prêtes ---------- */

export const FAMILLE: Record<Projet, Categorie> = { vendre: 'vendeur', acheter: 'acheteur', investir: 'investisseur' }

const ACHAT = (d: Dossier): (keyof Dossier)[] => ['origine', 'achat', 'annees', ...(estRecu(d) ? ['fraisAcquisition'] as const : [])]

/** Un achat comptant se passe d'apport, de revenus et de département. */
const clesOffres = (d: Dossier): (keyof Dossier)[] => rangsOffres(d).flatMap((n) => [
  cleOffre(n, 'Prix'), cleOffre(n, 'Financement'), cleOffre(n, 'Vente'), cleOffre(n, 'Mois'),
  ...(d[cleOffre(n, 'Financement')] === 'comptant' ? [] : [cleOffre(n, 'Apport'), cleOffre(n, 'Revenus'), 'dept' as const]),
])

/** Ce qu'il faut savoir du client pour qu'un résultat ne repose pas sur l'exemple de départ. */
const REQUIS: Record<string, (d: Dossier, saisi: Partial<Dossier>) => (keyof Dossier)[]> = {
  'net-vendeur': () => ['prix', 'honoraires'],
  'solde-vente': (d) => ['prix', 'honoraires', 'capitalDu', ...(d.residencePrincipale ? [] : ACHAT(d)), ...(d.capitalDu > 0 ? ['tauxPret'] as const : [])],
  'plus-value': (d) => (d.residencePrincipale ? ['prix'] : ['prix', 'honoraires', ...ACHAT(d)]),
  'prix-affiche': () => ['prix', 'dept'],
  'cout-attente': () => ['prix', 'interets', 'chargesMois', 'fonciere'],
  'strategie-prix': () => ['prix', 'honoraires', 'interets', 'chargesMois', 'fonciere'],
  'comparer-offres': (d) => ['honoraires', 'interets', 'chargesMois', 'fonciere', ...clesOffres(d)],
  estimation: () => ['surface', 'prixA', 'surfaceA', 'prixB', 'surfaceB', 'prixC', 'surfaceC'],
  'capacite-emprunt': () => ['revenus', 'credits', 'apport', 'dept'],
  mensualites: (_, saisi) => ('montant' in saisi ? ['montant'] : ['prix', 'apport', 'dept']),
  'frais-notaire': () => ['prix', 'dept'],
  'budget-total': () => ['prix', 'apport', 'dept'],
  negociation: () => ['prix', 'apport'],
  'pret-taux-zero': (d) => ['prix', 'logementPTZ', 'zone', 'revenuFiscal', 'personnes', 'apport', 'dept', ...(d.logementPTZ === 'ancien' ? ['travauxPTZ'] as const : [])],
  'variation-taux': () => ['revenus', 'credits', 'apport', 'dept'],
  'acheter-louer': () => ['prix', 'loyerActuel', 'apport', 'dept', 'chargesProprio'],
  'travaux-dpe': () => ['travauxDpe', 'dpeActuel', 'dpeVise', 'prix', 'typeBien', 'revenuFiscal', 'personnes'],
  rentabilite: () => ['prixLoc', 'loyer', 'apportLoc', 'travauxLoc', 'fonciereLoc', 'chargesLoc', 'dept'],
}

export const manquants = (o: Outil, d: Dossier, saisi: Partial<Dossier>): (keyof Dossier)[] =>
  o.categorie === 'activite' ? [] : (REQUIS[o.id]?.(d, saisi) ?? o.cles).filter((c) => !(c in saisi))

export const estPrete = (o: Outil, d: Dossier, saisi: Partial<Dossier>) => manquants(o, d, saisi).length === 0

const NOMS = new Map(Object.values(FICHES).flat().flatMap((s) => s.champs).map((c) => [c.cle as keyof Dossier, c.label]))
/** Noms des chiffres manquants qui se saisissent dans la fiche de ce projet. */
export function nomsManquants(projet: Projet, cles: (keyof Dossier)[]) {
  const fiche = new Set(FICHES[projet].flatMap((s) => s.champs.map((c) => c.cle as keyof Dossier)))
  return cles.filter((c) => fiche.has(c)).map((c) => NOMS.get(c)!)
}
