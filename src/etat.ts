import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Jour } from './calc/echeances'
import {
  dossierClient, dossierLibre, estVierge, lireClients, lireLibre, lireMarche, lireProfil, MARCHE_DEFAUT, nouveauClient, PROFIL_VIDE, separer,
  type Client, type Marche, type Profil, type Projet,
} from './donnees'
import { DEFAUT, type Dossier } from './dossier'
import { fusionner, type Contenu } from './sauvegarde'

/** Tout reste sur l'appareil. Seule l'adresse d'un rendez-vous à préparer part vers des services publics : voir services.ts. */
const PREFIXE = 'calculette-immo:'

function lire(cle: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIXE + cle) ?? 'null')
  } catch {
    return null
  }
}
function ecrire(cle: string, valeur: unknown) {
  try {
    localStorage.setItem(PREFIXE + cle, JSON.stringify(valeur))
    return true
  } catch {
    return false
  }
}

export function aujourdhui(date = new Date()): Jour {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Garde un état sur l'appareil, et le relit s'il change dans un autre onglet. */
function useMemoire<T>(cle: string, valider: (x: unknown) => T) {
  const [valeur, setValeur] = useState(() => valider(lire(cle)))
  const [enregistre, setEnregistre] = useState(true)
  const changer = useCallback((maj: (avant: T) => T) => setValeur((avant) => maj(avant)), [])
  useEffect(() => {
    // Sans changement réel, on n'écrit rien : deux onglets ne se répondent pas en boucle.
    if (JSON.stringify(valeur) !== JSON.stringify(valider(lire(cle)))) setEnregistre(ecrire(cle, valeur))
  }, [cle, valeur, valider])
  useEffect(() => {
    const suivre = (e: StorageEvent) => e.key === PREFIXE + cle && setValeur(valider(lire(cle)))
    addEventListener('storage', suivre)
    return () => removeEventListener('storage', suivre)
  }, [cle, valider])
  return [valeur, changer, enregistre] as const
}

const lireActif = (x: unknown) => (typeof x === 'string' ? x : '')
const lireInstant = (x: unknown) => (typeof x === 'number' && x > 0 ? x : 0)

const sans = (saisi: Partial<Dossier>, cles: (keyof Dossier)[]) =>
  Object.fromEntries(Object.entries(saisi).filter(([k]) => !cles.includes(k as keyof Dossier))) as Partial<Dossier>

export function useEtatRacine() {
  const [libre, setLibre] = useMemoire('dossier', lireLibre)
  const [clients, setClients, clientsEnregistres] = useMemoire('clients', lireClients)
  const [actif, setActif] = useMemoire('client', lireActif)
  const [marche, setMarche] = useMemoire('marche', lireMarche)
  const [profil, setProfil, profilEnregistre] = useMemoire('profil', lireProfil)
  /** Instant de la dernière sauvegarde faite depuis cet appareil. */
  const [sauvegarde, setSauvegarde] = useMemoire('sauvegarde', lireInstant)

  const client = clients.find((c) => c.id === actif) ?? null
  const id = client?.id
  const base = useMemo<Dossier>(() => ({ ...DEFAUT, taux: marche.taux[25] }), [marche])
  const saisi = useMemo(() => client?.dossiers[client.projet] ?? {}, [client])
  const d = useMemo(() => (client ? dossierClient(base, libre, client.projet, saisi) : dossierLibre(base, libre)), [base, client, libre, saisi])

  const majFiche = useCallback((maj: (c: Client) => Partial<Client>) => {
    const modifieLe = Date.now()
    setClients((l) => l.map((c) => (c.id === id ? { ...c, ...maj(c), modifieLe } : c)))
  }, [id, setClients])
  const majClient = useCallback((m: Partial<Omit<Client, 'id' | 'modifieLe'>>) => majFiche(() => m), [majFiche])
  const majSaisi = useCallback((maj: (avant: Partial<Dossier>) => Partial<Dossier>) =>
    majFiche((c) => ({ dossiers: { ...c.dossiers, [c.projet]: maj(c.dossiers[c.projet] ?? {}) } })), [majFiche])
  // Seuls les champs modifiés sont gardés : une valeur de départ corrigée profite ainsi à tous.
  const majLibre = useCallback((m: Partial<Dossier>) =>
    setLibre((avant) => Object.fromEntries(Object.entries({ ...avant, ...m }).filter(([k, v]) => k === 'prixActuel' || v !== base[k as keyof Dossier]))), [base, setLibre])

  const modifier = useCallback((m: Partial<Dossier>) => {
    if (!id) return majLibre(m)
    const { personnel, client: propre } = separer(m)
    if (Object.keys(personnel).length) majLibre(personnel)
    if (Object.keys(propre).length) majSaisi((avant) => ({ ...avant, ...propre }))
  }, [id, majLibre, majSaisi])

  const effacer = useCallback((cles: (keyof Dossier)[]) => {
    setLibre((avant) => sans(avant, id ? cles.filter((c) => Object.keys(separer({ [c]: 0 }).personnel).length) : cles))
    if (id) majSaisi((avant) => sans(avant, cles))
  }, [id, majSaisi, setLibre])

  const choisir = useCallback((choix: string) => {
    setActif(() => choix)
    setClients((l) => l.map((c) => (c.id === choix ? { ...c, ouvertLe: aujourdhui() } : c)))
  }, [setActif, setClients])

  const creer = useCallback(() => {
    const vierge = clients.find(estVierge)
    if (vierge) return choisir(vierge.id)
    const c = nouveauClient(Date.now().toString(36) + Math.random().toString(36).slice(2, 8), aujourdhui())
    setClients((l) => [c, ...l])
    setActif(() => c.id)
    // Demande au navigateur de ne pas effacer les fiches pour faire de la place.
    navigator.storage?.persist?.().catch(() => {})
  }, [choisir, clients, setActif, setClients])

  const supprimer = useCallback((cible: string) => setClients((l) => l.filter((c) => c.id !== cible)), [setClients])
  const changerProjet = useCallback((projet: Projet) => majClient({ projet }), [majClient])
  const releverTaux = useCallback((taux: Marche['taux'] | null) =>
    setMarche(() => (taux ? { taux, releve: aujourdhui(), perso: true } : MARCHE_DEFAUT)), [setMarche])
  const majProfil = useCallback((m: Partial<Profil>) => setProfil((p) => ({ ...p, ...m })), [setProfil])

  /** Ajoute les fiches d'un autre appareil. Le profil et les réglages ne sont remplacés que sur demande. */
  const importer = useCallback((c: Contenu, avecReglages: boolean) => {
    setClients((l) => fusionner(l, c.clients))
    if (!avecReglages) return
    setProfil(() => c.profil)
    setLibre(() => c.personnel)
    setMarche(() => c.marche)
  }, [setClients, setLibre, setMarche, setProfil])
  const noterSauvegarde = useCallback((instant: number) => setSauvegarde(() => instant), [setSauvegarde])

  return {
    dossier: useMemo(() => ({ d, modifier, effacer }), [d, modifier, effacer]),
    etat: {
      clients, client, saisi, marche, profil, base, personnel: libre, enregistre: clientsEnregistres && profilEnregistre, sauvegarde,
      choisir, creer, supprimer, majClient, changerProjet, releverTaux, majProfil, importer, noterSauvegarde,
    },
  }
}

export type Etat = ReturnType<typeof useEtatRacine>['etat']
const rien = () => {}
export const ETAT_VIDE: Etat = {
  clients: [], client: null, saisi: {}, marche: MARCHE_DEFAUT, profil: PROFIL_VIDE, base: DEFAUT, personnel: {}, enregistre: true, sauvegarde: 0,
  choisir: rien, creer: rien, supprimer: rien, majClient: rien, changerProjet: rien, releverTaux: rien, majProfil: rien, importer: rien, noterSauvegarde: rien,
}
export const EtatContexte = createContext<Etat>(ETAT_VIDE)
export const useEtat = () => useContext(EtatContexte)
