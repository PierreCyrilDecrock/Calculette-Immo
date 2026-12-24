/**
 * Services publics interrogés pour préparer un rendez-vous. Ils ne reçoivent que l'adresse du bien ou sa position,
 * jamais le nom du client ni ses chiffres. Tous acceptent les appels depuis un site sans serveur.
 */
import { DPE, type Dpe } from './calc/baremes'
import type { Jour } from './calc/echeances'
import { cadre, departementDe, RAYONS, regrouper, SANS_VENTES, ventesAutour, VENTES_VOULUES, type LigneDvf, type Position, type Secteur, type TypeBien } from './calc/secteur'

type Objet = Record<string, unknown>
const objet = (x: unknown): Objet => (typeof x === 'object' && x !== null ? (x as Objet) : {})
const liste = (x: unknown): Objet[] => (Array.isArray(x) ? x.map(objet) : [])
const texte = (x: unknown) => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : '')
const nombre = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)

const ESSAIS = 3
const DELAI = 20_000

/** Un service public peut couper la connexion ou tarder : on réessaie avant d'abandonner. */
async function lire(base: string, parametres: Record<string, string | number>, signal: AbortSignal): Promise<unknown> {
  const url = `${base}?${new URLSearchParams(Object.entries(parametres).map(([k, v]) => [k, String(v)]))}`
  for (let essai = 1; ; essai++) {
    const arret = new AbortController()
    const suivre = () => arret.abort()
    signal.addEventListener('abort', suivre)
    const minuteur = setTimeout(suivre, DELAI)
    try {
      const r = await fetch(url, { signal: arret.signal, referrerPolicy: 'no-referrer' })
      if (r.ok) return await r.json()
      // Une demande refusée le sera encore : inutile d'insister.
      if (r.status < 500 && r.status !== 429) essai = ESSAIS
      throw new Error(`${new URL(base).host} : ${r.status}`)
    } catch (e) {
      if (signal.aborted || essai >= ESSAIS) throw e
      await new Promise((ok) => setTimeout(ok, 400 * essai))
    } finally {
      clearTimeout(minuteur)
      signal.removeEventListener('abort', suivre)
    }
  }
}

/* ---------- Adresse ---------- */

export interface Adresse extends Position {
  /** Identifiant dans la Base Adresse Nationale. */
  id: string
  label: string
  codeCommune: string
  /** Vrai quand le numéro est trouvé, et pas seulement la rue ou la commune. */
  exacte: boolean
}

export function lireAdresses(x: unknown): Adresse[] {
  return liste(objet(x).features).flatMap((f) => {
    const p = objet(f.properties)
    const [lon, lat] = Array.isArray(objet(f.geometry).coordinates) ? (objet(f.geometry).coordinates as unknown[]).map(nombre) : []
    if (typeof lon !== 'number' || typeof lat !== 'number' || !texte(p.label) || !texte(p.citycode)) return []
    return [{ id: texte(p.id), label: texte(p.label), codeCommune: texte(p.citycode), exacte: p.type === 'housenumber', lat, lon }]
  })
}

export const chercherAdresses = async (q: string, signal: AbortSignal) =>
  lireAdresses(await lire('https://data.geopf.fr/geocodage/search', { q: q.trim().slice(0, 200), limit: 5, index: 'address' }, signal))

/* ---------- Ventes ---------- */

const DVF = 'https://www.data.gouv.fr/api/1/datasets/demandes-de-valeurs-foncieres-geolocalisees/'
const COLONNES: (keyof LigneDvf)[] = [
  'id_mutation', 'date_mutation', 'numero_disposition', 'nature_mutation', 'valeur_fonciere', 'adresse_numero', 'adresse_suffixe', 'adresse_nom_voie',
  'id_parcelle', 'lot1_numero', 'type_local', 'surface_reelle_bati', 'nombre_pieces_principales', 'nature_culture', 'surface_terrain', 'longitude', 'latitude',
]
const CHIFFRES = new Set<keyof LigneDvf>(['valeur_fonciere', 'surface_reelle_bati', 'nombre_pieces_principales', 'surface_terrain', 'longitude', 'latitude'])
export const lireLignes = (x: unknown) =>
  liste(x).map((l) => Object.fromEntries(COLONNES.map((c) => [c, CHIFFRES.has(c) ? nombre(l[c]) : texte(l[c])])) as unknown as LigneDvf)

/** Les fichiers des trois dernières années. Leur identifiant peut changer à chaque livraison : on le lit dans le catalogue. */
export function lireFichiers(x: unknown) {
  const fichiers = liste(objet(x).resources).flatMap((r) => {
    const annee = /^DVF (\d{4})\b/.exec(texte(r.title))?.[1]
    return annee && objet(r.extras)['analysis:parsing:parsing_table'] ? [{ id: texte(r.id), annee: Number(annee) }] : []
  })
  const annees = [...new Set(fichiers.map((f) => f.annee))].sort((a, b) => b - a).slice(0, 3)
  return fichiers.filter((f) => annees.includes(f.annee))
}

export type Bien = Adresse & { type: TypeBien; surface: number }
export type Ventes = { secteur: Secteur | null; depuis: number }

/** Une vente à cheval sur le bord du cadre serait incomplète : on lit un peu plus large. */
const MARGE = 200
/** Un cercle plus large ne doit pas faire télécharger plus de lignes que cela, d'après la densité déjà constatée. */
const LIGNES_MAX = 15_000

/** Rayon suivant à charger : jusqu'à deux crans plus loin, tant que le secteur n'est pas trop dense. */
export const rayonSuivant = (rayon: number, lignes: number) =>
  RAYONS.filter((r) => r > rayon).slice(0, 2).filter((r) => lignes * ((r + MARGE) / (rayon + MARGE)) ** 2 <= LIGNES_MAX).at(-1)

let fichiers: Promise<{ id: string; annee: number }[]> | null = null
const memoire = new Map<string, LigneDvf[]>()

async function lignesAutour(a: Adresse, rayon: number, sources: { id: string }[], signal: AbortSignal) {
  const cle = `${a.lat},${a.lon},${rayon}`
  const connues = memoire.get(cle)
  if (connues) return connues
  const c = cadre(a, rayon + MARGE)
  const lignes = (await Promise.all(sources.map(async (f) => lireLignes(await lire(`https://tabular-api.data.gouv.fr/api/resources/${f.id}/data/json/`, {
    columns: COLONNES.join(','), code_departement__exact: departementDe(a.codeCommune),
    latitude__greater: c.sud, latitude__less: c.nord, longitude__greater: c.ouest, longitude__less: c.est,
  }, signal))))).flat()
  if (memoire.size > 8) memoire.clear()
  memoire.set(cle, lignes)
  return lignes
}

export async function chercherVentes(bien: Bien, jour: Jour, signal: AbortSignal): Promise<Ventes> {
  if (!fichiers) fichiers = lire(DVF, {}, new AbortController().signal).then(lireFichiers)
  const sources = await fichiers.catch((e) => {
    fichiers = null
    throw e
  })
  if (!sources.length) {
    fichiers = null
    throw new Error('Aucun fichier de ventes trouvé')
  }
  let secteur: Secteur | null = null
  for (let rayon: number | undefined = RAYONS[0]; rayon;) {
    const lignes = await lignesAutour(bien, rayon, sources, signal)
    const charge: number = rayon
    secteur = ventesAutour(regrouper(lignes), bien, jour, RAYONS.filter((r) => r <= charge))
    rayon = (secteur?.ventes.length ?? 0) >= VENTES_VOULUES ? undefined : rayonSuivant(charge, lignes.length)
  }
  return { secteur, depuis: Math.min(...sources.map((f) => f.annee)) }
}

export const ventesPubliees = (a: Adresse) => !SANS_VENTES.includes(departementDe(a.codeCommune))

/* ---------- DPE ---------- */

export interface DpeTrouve {
  numero: string
  classe: Dpe
  date: Jour
  surface: number | null
  type: TypeBien
  /** Étage ou porte, tels que saisis par le diagnostiqueur. */
  situation: string
  electrique: boolean
}

/** Retire les rubriques laissées vides par le diagnostiqueur : « Bâtiment: , Etage: 5, Porte: » devient « Etage: 5 ». */
export const situer = (x: unknown) => texte(x).split(/[,;]/).map((s) => s.trim()).filter((s) => s && !s.endsWith(':')).join(', ')

const TYPES: TypeBien[] = ['appartement', 'maison']

/** Un DPE remplacé par un plus récent, ou périmé, ne compte plus. */
export function lireDpe(x: unknown, jour: Jour): DpeTrouve[] {
  const l = liste(objet(x).results)
  const remplaces = new Set(l.map((r) => texte(r.numero_dpe_remplace)).filter(Boolean))
  return l.flatMap((r) => {
    const classe = DPE.find((c) => c === r.etiquette_dpe)
    const type = TYPES.find((t) => t === r.type_batiment)
    const numero = texte(r.numero_dpe)
    if (!classe || !type || remplaces.has(numero)) return []
    if (texte(r.date_fin_validite_dpe) && texte(r.date_fin_validite_dpe) < jour) return []
    return [{
      numero, classe, type, date: texte(r.date_etablissement_dpe), surface: nombre(r.surface_habitable_logement),
      situation: situer(r.complement_adresse_logement), electrique: texte(r.type_energie_principale_chauffage) === 'Électricité',
    }]
  }).sort((a, b) => b.date.localeCompare(a.date))
}

export const chercherDpe = async (a: Adresse, jour: Jour, signal: AbortSignal) => lireDpe(await lire('https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines', {
  qs: `identifiant_ban:"${a.id}"`, size: 200, sort: '-date_etablissement_dpe',
  select: 'numero_dpe,numero_dpe_remplace,date_etablissement_dpe,date_fin_validite_dpe,etiquette_dpe,surface_habitable_logement,type_batiment,complement_adresse_logement,type_energie_principale_chauffage',
}, signal), jour)

/* ---------- Risques ---------- */

export interface Risque { nom: string; niveau: string; precision: string }
export interface Risques {
  /** Signalés à l'adresse même. */
  adresse: Risque[]
  /** Signalés dans la commune, sans information sur l'adresse. */
  inconnus: Risque[]
  /** Signalés dans la commune, mais pas à l'adresse. */
  ailleurs: Risque[]
  rapport: string
}

const NIVEAU = /^Risque (?:Existant|Concerne)(?: - (.+))?$/i

export function lireRisques(x: unknown): Risques {
  const o = objet(x)
  const r: Risques = { adresse: [], inconnus: [], ailleurs: [], rapport: '' }
  if (/^https:\/\/www\.georisques\.gouv\.fr\//.test(texte(o.url))) r.rapport = texte(o.url)
  for (const risque of [o.risquesNaturels, o.risquesTechnologiques].flatMap((g) => Object.values(objet(g)).map(objet))) {
    const nom = texte(risque.libelle)
    const ici = NIVEAU.exec(texte(risque.libelleStatutAdresse))
    const commune = NIVEAU.exec(texte(risque.libelleStatutCommune))
    if (!nom) continue
    if (ici) r.adresse.push({ nom, niveau: ici[1] ?? '', precision: texte(risque.specifique) })
    else if (commune) (/non Concerne/i.test(texte(risque.libelleStatutAdresse)) ? r.ailleurs : r.inconnus).push({ nom, niveau: commune[1] ?? '', precision: '' })
  }
  return r
}

export async function chercherRisques(a: Adresse, signal: AbortSignal) {
  const x = await lire('https://www.georisques.gouv.fr/api/v1/resultats_rapport_risque', { latlon: `${a.lon},${a.lat}` }, signal)
  // Une réponse sans aucune rubrique n'est pas une absence de risque.
  if (!objet(x).risquesNaturels) throw new Error('Réponse incomplète de Géorisques')
  return lireRisques(x)
}
