import type { Jour } from './calc/echeances'
import { estVierge, lireClients, lireLibre, lireMarche, lireProfil, MARCHE_DEFAUT, PROFIL_VIDE, type Client, type Marche, type Profil } from './donnees'
import type { Dossier } from './dossier'

/** Tout ce que le mandataire retrouve sur un autre appareil. */
export interface Contenu {
  clients: Client[]
  profil: Profil
  /** Chiffres réglés hors fiche client : commission, cotisations, objectifs… */
  personnel: Partial<Dossier>
  marche: Marche
  /** Calculettes masquées sur l'accueil. */
  masquees: string[]
}

const objet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export function lireContenu(x: unknown): Contenu {
  const c = objet(x) ? x : {}
  return {
    clients: lireClients(c.clients).filter((f) => f.id && !estVierge(f)),
    profil: lireProfil(c.profil), personnel: lireLibre(c.personnel), marche: lireMarche(c.marche),
    masquees: Array.isArray(c.masquees) ? c.masquees.filter((id) => typeof id === 'string') : [],
  }
}

/* ---------- Fichier protégé ---------- */

/**
 * Fichier texte, version 1 : la clé vient du mot de passe par PBKDF2 (SHA-256), le contenu est chiffré par AES-GCM 256 bits.
 * L'en-tête est signé avec le contenu. Une version déjà diffusée doit toujours pouvoir être ouverte.
 */
const FORMAT = 'calculette-immo'
const VERSION = 1
/** Minimum conseillé par l'OWASP pour PBKDF2-HMAC-SHA256 : chaque essai de mot de passe coûte cher. */
const ITERATIONS = 600_000
const ITERATIONS_MAX = 10_000_000
const AIDE = "Sauvegarde de Calculette Immo, protégée par mot de passe. Pour l'ouvrir : Mes clients, puis Sauvegarde, dans l'application."

export type Raison = 'etranger' | 'version' | 'motDePasse' | 'navigateur'
export class ErreurSauvegarde extends Error {
  readonly raison: Raison
  constructor(raison: Raison) {
    super(raison)
    this.raison = raison
  }
}

interface Enveloppe { version: number; iterations: number; sel: string; iv: string; donnees: string }

const enBase64 = (octets: Uint8Array) => {
  let s = ''
  for (let i = 0; i < octets.length; i += 8_192) s += String.fromCharCode(...octets.subarray(i, i + 8_192))
  return btoa(s)
}
const deBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const octets = (s: string) => new TextEncoder().encode(s)
const estBase64 = (x: unknown): x is string => typeof x === 'string' && x.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(x)

/** Les claviers n'écrivent pas tous pareil les accents et l'apostrophe. */
const normaliser = (motDePasse: string) => motDePasse.normalize('NFC').replace(/’/g, "'").trim()
export const LONGUEUR_MIN = 12
export const motDePasseValide = (motDePasse: string) => normaliser(motDePasse).length >= LONGUEUR_MIN

async function preparer(motDePasse: string, e: Omit<Enveloppe, 'donnees'>) {
  // Absent des pages ouvertes en http, sauf sur l'ordinateur lui-même (localhost).
  if (!crypto.subtle) throw new ErreurSauvegarde('navigateur')
  const secret = await crypto.subtle.importKey('raw', octets(normaliser(motDePasse)), 'PBKDF2', false, ['deriveKey'])
  const cle = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: deBase64(e.sel), iterations: e.iterations }, secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const reglage = { name: 'AES-GCM', iv: deBase64(e.iv), additionalData: octets([FORMAT, e.version, e.iterations, e.sel, e.iv].join('|')) }
  return { cle, reglage }
}

export async function chiffrer(contenu: Contenu, motDePasse: string): Promise<string> {
  const hasard = (n: number) => enBase64(crypto.getRandomValues(new Uint8Array(n)))
  const e = { version: VERSION, iterations: ITERATIONS, sel: hasard(16), iv: hasard(12) }
  const { cle, reglage } = await preparer(motDePasse, e)
  const donnees = new Uint8Array(await crypto.subtle.encrypt(reglage, cle, octets(JSON.stringify(contenu))))
  return JSON.stringify({ aide: AIDE, format: FORMAT, ...e, donnees: enBase64(donnees) }, null, 1)
}

/** Vérifie que le fichier vient de l'application, avant de demander le mot de passe. */
export function reconnaitre(texte: string): Enveloppe {
  let x: unknown
  try {
    x = JSON.parse(texte.replace(/^\ufeff/, ''))
  } catch {
    throw new ErreurSauvegarde('etranger')
  }
  if (!objet(x) || x.format !== FORMAT || !Number.isInteger(x.version)) throw new ErreurSauvegarde('etranger')
  const { version, iterations, sel, iv, donnees } = x
  if ((version as number) > VERSION) throw new ErreurSauvegarde('version')
  if (!Number.isInteger(iterations) || (iterations as number) < 1 || (iterations as number) > ITERATIONS_MAX || !estBase64(sel) || !estBase64(iv) || !estBase64(donnees))
    throw new ErreurSauvegarde('etranger')
  return { version: version as number, iterations: iterations as number, sel, iv, donnees }
}

export async function ouvrir(texte: string, motDePasse: string): Promise<Contenu> {
  const e = reconnaitre(texte)
  const { cle, reglage } = await preparer(motDePasse, e)
  // Un mauvais mot de passe et un fichier modifié échouent de la même façon : on ne peut pas les distinguer.
  const clair = await crypto.subtle.decrypt(reglage, cle, deBase64(e.donnees)).catch(() => { throw new ErreurSauvegarde('motDePasse') })
  return lireContenu(JSON.parse(new TextDecoder().decode(clair)))
}

/* ---------- Réunion de deux appareils ---------- */

export interface Bilan { ajouts: Client[]; majs: Client[]; gardees: Client[]; identiques: Client[] }

/** Pour une fiche présente des deux côtés, la dernière modifiée l'emporte. Rien n'est jamais supprimé. */
export function comparer(ici: Client[], fichier: Client[]): Bilan {
  const presentes = new Map(ici.map((c) => [c.id, c]))
  const uniques = new Map<string, Client>()
  for (const c of fichier) if (c.modifieLe >= (uniques.get(c.id)?.modifieLe ?? 0)) uniques.set(c.id, c)
  const bilan: Bilan = { ajouts: [], majs: [], gardees: [], identiques: [] }
  for (const c of uniques.values()) {
    const p = presentes.get(c.id)
    bilan[!p ? 'ajouts' : c.modifieLe > p.modifieLe ? 'majs' : c.modifieLe < p.modifieLe ? 'gardees' : 'identiques'].push(c)
  }
  return bilan
}

export function fusionner(ici: Client[], fichier: Client[]): Client[] {
  const { ajouts, majs } = comparer(ici, fichier)
  const nouvelles = new Map(majs.map((c) => [c.id, c]))
  return [...ici.map((c) => nouvelles.get(c.id) ?? c), ...ajouts]
}

const reglages = ({ profil, personnel, marche, masquees }: Contenu) =>
  JSON.stringify([profil, Object.entries(personnel).sort(([a], [b]) => a.localeCompare(b)), marche, [...masquees].sort()])
export const memesReglages = (a: Contenu, b: Contenu) => reglages(a) === reglages(b)
export const sansReglages = (c: Contenu) => memesReglages(c, { clients: [], profil: PROFIL_VIDE, personnel: {}, marche: MARCHE_DEFAUT, masquees: [] })

/* ---------- Repères ---------- */

/** Fiches créées ou modifiées depuis la dernière sauvegarde. Zéro veut dire : aucune sauvegarde encore. */
export const aSauvegarder = (clients: Client[], derniere: number) =>
  clients.filter((c) => !estVierge(c) && (derniere === 0 || c.modifieLe > derniere)).length

/** Le menu de partage d'Android accepte .txt, mais refuse .json. */
export const nomSauvegarde = (jour: Jour) => `calculette-immo-${jour}.txt`
