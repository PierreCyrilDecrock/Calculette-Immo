/**
 * Ventes réelles autour d'une adresse, à partir des demandes de valeurs foncières (DVF).
 * Le fichier public compte une ligne par local et par terrain : il faut d'abord reconstituer chaque vente.
 */
import type { Jour } from './echeances'

export interface Position { lat: number; lon: number }
export type TypeBien = 'appartement' | 'maison'

/** Une ligne du fichier public, avec les colonnes utiles seulement. */
export interface LigneDvf {
  id_mutation: string
  date_mutation: Jour
  numero_disposition: string
  nature_mutation: string
  valeur_fonciere: number | null
  adresse_numero: string
  adresse_suffixe: string
  adresse_nom_voie: string
  id_parcelle: string
  lot1_numero: string
  type_local: string
  surface_reelle_bati: number | null
  nombre_pieces_principales: number | null
  nature_culture: string
  surface_terrain: number | null
  longitude: number | null
  latitude: number | null
}

export interface VenteReelle extends Position {
  id: string
  date: Jour
  prix: number
  surface: number
  type: TypeBien
  pieces: number
  /** Terrain vendu avec le bien, en m². */
  terrain: number
  /** Cave, garage ou autre annexe comprise dans le prix. */
  dependance: boolean
  adresse: string
}

const RAYON_TERRE = 6_371_008.8
const rad = (degres: number) => (degres * Math.PI) / 180

/** Distance à vol d'oiseau, en mètres. */
export function distance(a: Position, b: Position) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * RAYON_TERRE * Math.asin(Math.sqrt(h))
}

/** Carré qui contient tout le cercle de ce rayon, en mètres. */
export function cadre(c: Position, rayon: number) {
  const dLat = (rayon / RAYON_TERRE) * (180 / Math.PI)
  const dLon = dLat / Math.cos(rad(c.lat))
  return { sud: c.lat - dLat, nord: c.lat + dLat, ouest: c.lon - dLon, est: c.lon + dLon }
}

export function mediane(valeurs: number[]) {
  const l = [...valeurs].sort((a, b) => a - b)
  const m = Math.floor(l.length / 2)
  return l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2
}

const TYPES: Record<string, TypeBien> = { Appartement: 'appartement', Maison: 'maison' }
const DEPENDANCE = 'Dépendance'

/**
 * Nombre de logements d'une vente. Un même logement est répété pour chaque nature de terrain :
 * deux lignes identiques avec le même terrain sont en revanche deux logements.
 */
function logements(lignes: LigneDvf[]) {
  const vus = new Map<string, { ligne: LigneDvf; parTerrain: Map<string, number> }>()
  for (const l of lignes) {
    if (!(l.type_local in TYPES)) continue
    const cle = [l.id_parcelle, l.type_local, l.surface_reelle_bati, l.nombre_pieces_principales, l.lot1_numero, l.adresse_numero, l.adresse_suffixe].join('|')
    const v = vus.get(cle) ?? { ligne: l, parTerrain: new Map() }
    const terrain = `${l.nature_culture}|${l.surface_terrain}`
    v.parTerrain.set(terrain, (v.parTerrain.get(terrain) ?? 0) + 1)
    vus.set(cle, v)
  }
  const liste = [...vus.values()]
  return { premier: liste[0]?.ligne, nombre: liste.reduce((n, v) => n + Math.max(...v.parTerrain.values()), 0) }
}

const adresse = (l: LigneDvf) => [`${l.adresse_numero}${l.adresse_suffixe}`, l.adresse_nom_voie].filter(Boolean).join(' ')

/**
 * Ne garde que les ventes dont le prix correspond à un seul logement. Une vente en bloc, avec un commerce,
 * sur plan, aux enchères ou par échange ne donne pas un prix au m² comparable.
 */
export function regrouper(lignes: LigneDvf[]): VenteReelle[] {
  const groupes = new Map<string, LigneDvf[]>()
  for (const l of lignes) {
    const g = groupes.get(l.id_mutation)
    if (g) g.push(l)
    else groupes.set(l.id_mutation, [l])
  }
  return [...groupes].flatMap(([id, g]) => {
    const { premier: l, nombre } = logements(g)
    if (!l || nombre !== 1) return []
    if (g.some((x) => x.nature_mutation !== 'Vente' || x.numero_disposition !== l.numero_disposition || (x.type_local && x.type_local !== DEPENDANCE && !(x.type_local in TYPES)))) return []
    if (!l.valeur_fonciere || !l.surface_reelle_bati || l.surface_reelle_bati < 9 || l.latitude === null || l.longitude === null) return []
    const terrains = new Map(g.map((x) => [`${x.id_parcelle}|${x.nature_culture}|${x.surface_terrain}`, x.surface_terrain ?? 0]))
    return [{
      id, date: l.date_mutation, prix: l.valeur_fonciere, surface: l.surface_reelle_bati, type: TYPES[l.type_local], pieces: l.nombre_pieces_principales ?? 0,
      terrain: [...terrains.values()].reduce((a, b) => a + b, 0), dependance: g.some((x) => x.type_local === DEPENDANCE),
      adresse: adresse(l), lat: l.latitude, lon: l.longitude,
    }]
  })
}

/* ---------- Ventes comparables ---------- */

/** On élargit le cercle jusqu'à trouver assez de ventes. */
export const RAYONS = [300, 500, 1_000, 2_000, 5_000]
export const VENTES_VOULUES = 8
/** Écart de surface accepté avec le bien, en %. */
export const ECART_SURFACE = 30
/** Au-delà de ce rapport avec la médiane, le prix n'est pas celui d'une vente ordinaire (famille, part, erreur). */
const HORS_NORME = 2.5

export interface Comparable extends VenteReelle { distance: number; prixM2: number }
export interface Secteur {
  /** De la plus ressemblante à la moins ressemblante. */
  ventes: Comparable[]
  rayon: number
  /** Ventes écartées pour un prix au m² hors norme. */
  ecartees: number
  median: number
  /** La moitié des ventes se situe entre ces deux prix au m². */
  quartiles: [number, number]
}

/** Valeur sous laquelle se trouve cette part des ventes, par interpolation. */
function quantile(tries: number[], part: number) {
  const i = (tries.length - 1) * part
  const bas = Math.floor(i)
  return tries[bas] + (tries[Math.ceil(i)] - tries[bas]) * (i - bas)
}

const moisEntre = (a: Jour, b: Jour) => {
  const [x, y] = [a, b].map((j) => j.split('-').map(Number))
  return (y[0] - x[0]) * 12 + y[1] - x[1]
}

/** Plus c'est petit, plus la vente ressemble : distance, surface et ancienneté pèsent autant. */
const ecart = (v: Comparable, surface: number, rayon: number, jour: Jour) =>
  v.distance / rayon + Math.abs(v.surface / surface - 1) / (ECART_SURFACE / 100) + Math.max(0, moisEntre(v.date, jour)) / 36

export function ventesAutour(ventes: VenteReelle[], bien: Position & { type: TypeBien; surface: number }, jour: Jour, rayons = RAYONS): Secteur | null {
  const semblables = ventes
    .filter((v) => v.type === bien.type && Math.abs(v.surface / bien.surface - 1) <= ECART_SURFACE / 100 + 1e-9)
    .map((v) => ({ ...v, distance: distance(bien, v), prixM2: v.prix / v.surface }))
  const cercles = rayons.map((rayon) => {
    const proches = semblables.filter((v) => v.distance <= rayon)
    const repere = proches.length ? mediane(proches.map((v) => v.prixM2)) : 0
    const gardees = proches.filter((v) => v.prixM2 >= repere / HORS_NORME && v.prixM2 <= repere * HORS_NORME)
    return { rayon, gardees, ecartees: proches.length - gardees.length }
  })
  const c = cercles.find((x) => x.gardees.length >= VENTES_VOULUES) ?? cercles.at(-1)!
  if (!c.gardees.length) return null
  const m2 = c.gardees.map((v) => v.prixM2).sort((a, b) => a - b)
  return {
    ventes: c.gardees.sort((a, b) => ecart(a, bien.surface, c.rayon, jour) - ecart(b, bien.surface, c.rayon, jour)),
    rayon: c.rayon, ecartees: c.ecartees, median: mediane(m2), quartiles: [quantile(m2, 0.25), quantile(m2, 0.75)],
  }
}

/** Écart en % entre la médiane des ventes retenues et celle du secteur : trois ventes peuvent en être loin. */
export const ecartAuSecteur = (retenues: Comparable[], s: Secteur) => (mediane(retenues.map((v) => v.prixM2)) / s.median - 1) * 100

/* ---------- Adresse ---------- */

/** Département d'une commune : trois chiffres outre-mer, 2A ou 2B en Corse. */
export const departementDe = (codeCommune: string) => codeCommune.slice(0, codeCommune.startsWith('97') ? 3 : 2)

/** Le livre foncier d'Alsace-Moselle et Mayotte ne publient pas leurs ventes dans ce fichier. */
export const SANS_VENTES = ['57', '67', '68', '976']
