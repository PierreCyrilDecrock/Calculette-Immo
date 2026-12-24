import type { Jour } from './calc/echeances'
import { TAUX_MOYENS, TAUX_RELEVES_LE } from './calc/baremes'
import { DEFAUT, type Dossier } from './dossier'
import { budget } from './budget'

/* ---------- Clients ---------- */

export type Projet = 'vendre' | 'acheter' | 'investir'
export const PROJETS: Projet[] = ['vendre', 'acheter', 'investir']

export interface Client {
  id: string
  nom: string
  telephone: string
  email: string
  /** Adresse du bien, telle que retenue pour préparer le rendez-vous. */
  adresse: string
  projet: Projet
  /** Ce qui a été saisi, projet par projet : le prix vendu n'est pas le prix acheté. */
  dossiers: Partial<Record<Projet, Partial<Dossier>>>
  ouvertLe: Jour
  /** Instant de la dernière modification, en millisecondes : départage deux appareils. Zéro si inconnu. */
  modifieLe: number
}

/** Ces chiffres sont ceux du mandataire : ils ne changent pas d'un client à l'autre. */
const PERSONNELS = new Set<keyof Dossier>([
  'part', 'cotisations', 'fraisDossierVente', 'versementLiberatoire', 'tmi', 'ventes', 'revenuVise', 'fraisFixes', 'mandatsVendus', 'estimationsGagnees', 'visitesParVente',
  // Rythme des ventes sur son secteur.
  'prixHautBaisse', 'delaiHaut', 'delaiJuste', 'delaiBas', 'negoHaut', 'negoJuste', 'negoBas',
])

export function separer(m: Partial<Dossier>) {
  const personnel: Partial<Dossier> = {}
  const client: Partial<Dossier> = {}
  for (const [k, v] of Object.entries(m)) Object.assign(PERSONNELS.has(k as keyof Dossier) ? personnel : client, { [k]: v })
  return { personnel, client }
}

const arrondi = (n: number, pas: number) => Math.round(n / pas) * pas

/** Sans client : l'exemple de départ, puis ce qui a été réglé. */
export const dossierLibre = (base: Dossier, saisi: Partial<Dossier>): Dossier => {
  const d = { ...base, ...saisi }
  return saisi.prixActuel === undefined ? { ...d, prixActuel: d.prix } : d
}

/** Avec un client : ce qui découle de sa fiche est déduit, plutôt que repris de l'exemple. */
export function dossierClient(base: Dossier, personnel: Partial<Dossier>, projet: Projet, saisi: Partial<Dossier>): Dossier {
  const d = dossierLibre({ ...base, travauxAchat: 0, ...separer(personnel).personnel }, saisi)
  const deduit: Partial<Dossier> = {}
  if (saisi.prix !== undefined) {
    deduit.prixCompare = arrondi(d.prix * 0.9375, 5_000)
    deduit.offre = arrondi(d.prix * 0.95, 1_000)
    if (projet === 'acheter') {
      deduit.montant = Math.round(budget(d).emprunt)
      deduit.prixPTZ = d.prix
    }
  }
  return { ...d, ...deduit, ...saisi }
}

const objet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const texte = (x: unknown) => (typeof x === 'string' ? x : '')
const JOUR = /^\d{4}-\d{2}-\d{2}$/

/** On ne garde que les champs connus et du bon type, pour survivre aux changements de version. */
export function lireSaisi(x: unknown): Partial<Dossier> {
  if (!objet(x)) return {}
  return Object.fromEntries(Object.entries(x).filter(([k, v]) => k in DEFAUT && typeof v === typeof DEFAUT[k as keyof Dossier] && (typeof v !== 'number' || Number.isFinite(v))))
}

/** Chiffres réglés hors fiche client. */
export function lireLibre(x: unknown): Partial<Dossier> {
  const saisi = lireSaisi(x)
  // Ancienne valeur de départ de la garantie, remplacée après vérification de la source.
  if (saisi.garantie === 1.2) delete saisi.garantie
  return saisi
}

export function lireClients(x: unknown): Client[] {
  if (!Array.isArray(x)) return []
  return x.filter(objet).filter((c) => typeof c.id === 'string').map((c) => ({
    id: c.id as string, nom: texte(c.nom), telephone: texte(c.telephone), email: texte(c.email), adresse: texte(c.adresse),
    projet: PROJETS.find((p) => p === c.projet) ?? 'vendre',
    dossiers: Object.fromEntries(PROJETS.filter((p) => objet(c.dossiers) && p in c.dossiers).map((p) => [p, lireSaisi((c.dossiers as Record<string, unknown>)[p])])),
    ouvertLe: JOUR.test(texte(c.ouvertLe)) ? texte(c.ouvertLe) : '2026-12-24',
    modifieLe: typeof c.modifieLe === 'number' && c.modifieLe > 0 ? c.modifieLe : 0,
  }))
}

export const nouveauClient = (id: string, ouvertLe: Jour): Client =>
  ({ id, nom: '', telephone: '', email: '', adresse: '', projet: 'vendre', dossiers: {}, ouvertLe, modifieLe: 0 })

export const estVierge = (c: Client) => !c.nom && !c.telephone && !c.email && !c.adresse && Object.values(c.dossiers).every((d) => Object.keys(d).length === 0)
export const nomClient = (c: Client) => c.nom.trim() || 'Client sans nom'
export const initiales = (c: Client) =>
  nomClient(c).split(/\s+/).filter((m) => /^\p{L}/u.test(m) && m !== 'et').slice(0, 2).map((m) => m[0].toUpperCase()).join('')

/* ---------- Taux du marché ---------- */

export type DureeMarche = 15 | 20 | 25
export const DUREES_MARCHE: DureeMarche[] = [15, 20, 25]
export interface Marche {
  taux: Record<DureeMarche, number>
  releve: Jour
  /** Vrai quand le mandataire a relevé lui-même les taux. */
  perso: boolean
}
export const MARCHE_DEFAUT: Marche = { taux: { 15: TAUX_MOYENS[15], 20: TAUX_MOYENS[20], 25: TAUX_MOYENS[25] }, releve: TAUX_RELEVES_LE, perso: false }

/** Un relevé personnel s'efface devant des taux plus récents livrés avec l'application. */
export function lireMarche(x: unknown): Marche {
  if (!objet(x) || !objet(x.taux) || !JOUR.test(texte(x.releve)) || texte(x.releve) < TAUX_RELEVES_LE) return MARCHE_DEFAUT
  const t = x.taux
  if (!DUREES_MARCHE.every((n) => typeof t[n] === 'number' && (t[n] as number) >= 0 && (t[n] as number) <= 15)) return MARCHE_DEFAUT
  return { taux: { 15: t[15] as number, 20: t[20] as number, 25: t[25] as number }, releve: texte(x.releve), perso: true }
}

/* ---------- Profil du mandataire ---------- */

export const COULEURS = { orange: '#ff8d5c', bleu: '#7db8ff', vert: '#56dcb8', jaune: '#ffcf3f', nuit: '#1b1d2a' }
export type Couleur = keyof typeof COULEURS
export interface Profil {
  nom: string
  telephone: string
  email: string
  reseau: string
  rsac: string
  /** Greffe d'immatriculation. */
  rsacLieu: string
  /** Entrepreneur individuel : la mention « EI » suit alors le nom. */
  ei: boolean
  /** Agence titulaire de la carte professionnelle, et son garant financier. */
  agence: string
  garant: string
  /** Image réduite, au format data:image/png. */
  logo: string
  couleur: Couleur
}
export const PROFIL_VIDE: Profil = { nom: '', telephone: '', email: '', reseau: '', rsac: '', rsacLieu: '', ei: true, agence: '', garant: '', logo: '', couleur: 'orange' }

export function lireProfil(x: unknown): Profil {
  if (!objet(x)) return PROFIL_VIDE
  return {
    nom: texte(x.nom), telephone: texte(x.telephone), email: texte(x.email), reseau: texte(x.reseau), rsac: texte(x.rsac), rsacLieu: texte(x.rsacLieu),
    ei: x.ei !== false, agence: texte(x.agence), garant: texte(x.garant),
    logo: texte(x.logo).startsWith('data:image/png;base64,') ? texte(x.logo) : '',
    couleur: Object.hasOwn(COULEURS, texte(x.couleur)) ? (x.couleur as Couleur) : 'orange',
  }
}
