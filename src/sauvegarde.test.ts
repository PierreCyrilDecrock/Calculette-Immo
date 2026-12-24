import { beforeAll, describe, expect, it, vi } from 'vitest'
import { lireClients, MARCHE_DEFAUT, nouveauClient, PROFIL_VIDE, type Client } from './donnees'
import { DEFAUT } from './dossier'
import {
  aSauvegarder, chiffrer, comparer, ErreurSauvegarde, fusionner, lireContenu, memesReglages, motDePasseValide, nomSauvegarde, ouvrir, reconnaitre, sansReglages,
  type Contenu,
} from './sauvegarde'

const MDP = 'trois mots simples'
const fiche = (id: string, modifieLe: number, plus: Partial<Client> = {}): Client =>
  ({ ...nouveauClient(id, '2026-12-24'), nom: `Client ${id}`, modifieLe, ...plus })
const CONTENU: Contenu = {
  clients: [
    fiche('a', 10, { nom: 'Zoé Exemple', telephone: '01 23 45 67 89', email: 'zoe@exemple.fr', dossiers: { vendre: { prix: 320_000, honoraires: 5, residencePrincipale: true }, acheter: { apport: 0 } } }),
    fiche('b', 20, { projet: 'investir', dossiers: { investir: { prixLoc: 180_000.5 } } }),
  ],
  profil: { ...PROFIL_VIDE, nom: 'Agent Exemple', rsac: '123 456 789', ei: false, logo: `data:image/png;base64,${'A'.repeat(300_000)}`, couleur: 'nuit' },
  personnel: { part: 80 },
  marche: { taux: { 15: 3.4, 20: 3.6, 25: 3.75 }, releve: '2027-01-10', perso: true },
  masquees: ['viager'],
}
/** Fabriqué avec une autre bibliothèque (Python, cryptography) : un ancien fichier doit toujours s'ouvrir. */
const TEMOIN = '{"format": "calculette-immo", "version": 1, "iterations": 600000, "sel": "AAECAwQFBgcICQoLDA0ODw==", "iv": "ZGVmZ2hpamtsbW5v", "donnees": "XhJ9+P9Zg5hkYhL7fuT2vC4BCKsSdUcfWTvqpf6t6/nsuOvYCw5bqwqRagWZMuxw0+BlvOqd6Xcd3QQtMYO9WJoHXizmc5GGTJwix42DSxY4gau1iPE7kQNpGthR+opkOMWQokBUOiY26LVhI7/XEe7tOz3C/SiUf8mKtSc9+lLnWxGX2R7hKXWrrc5CCFBX/UENQ7vkmDHPG8dzDhHCuaAQrfoWC5F/QfQCUE5Bb0lopGGa69W31kK5LrBs7p6eDXSypowS+a4JTi1gpuYE7JNsJNC5XxIKayCPyu6BwNyVpFAM2Sk5cQp1D46EIAhgy2PUfLKF1YSV8ICD0UrgRiT6aq4eWoaq3EIkrcxy1fmAItyjJGcVpEi3ezXltjqWKrkeDn1tWEmm+8wogNk0epbTdR0d76SgyA9Ddh9PG38UEVF//JVMY2QMyK5UyU9lbNO/aKVEEIUzhRSYoRNC7f4HzBQTJksIyRKum1FSZ0KqonzFDgVGA05cqkGOokVe6IEVnsgypdW6PM8gZA=="}'

const raison = async (p: Promise<unknown>) => {
  const e = await p.then(() => null, (x: unknown) => x)
  expect(e).toBeInstanceOf(ErreurSauvegarde)
  return (e as ErreurSauvegarde).raison
}

describe('fichier de sauvegarde', () => {
  let texte = ''
  beforeAll(async () => { texte = await chiffrer(CONTENU, MDP) })

  it('se rouvre à l’identique avec le bon mot de passe', async () => expect(await ouvrir(texte, MDP)).toEqual(CONTENU))
  it('garde tous les chiffres des calculettes, offres reçues et délais de vente compris', async () => {
    const complet: Contenu = { ...CONTENU, clients: [fiche('c', 1, { dossiers: { vendre: { ...DEFAUT, offre1Prix: 301_000 }, acheter: DEFAUT, investir: DEFAUT } })], personnel: { ...DEFAUT, delaiJuste: 90 } }
    expect(await ouvrir(await chiffrer(complet, MDP), MDP)).toEqual(complet)
  })
  it('garde ce qu’un rendez-vous préparé a mis dans la fiche : adresse, DPE et ventes retenues', async () => {
    const vendre = { typeBien: 'maison', surface: 110, dept: '69', dpe: 'E', prixA: 358_000, surfaceA: 86, prixB: 265_000, surfaceB: 100, prixC: 585_000, surfaceC: 110 } as const
    const [c] = (await ouvrir(await chiffrer({ ...CONTENU, clients: [fiche('r', 1, { adresse: '12 Rue Inventée 69001 Lyon', dossiers: { vendre } })] }, MDP), MDP)).clients
    expect(c.adresse).toBe('12 Rue Inventée 69001 Lyon')
    expect(c.dossiers.vendre).toEqual(vendre)
  })
  it('garde une fiche qui ne contient encore qu’une adresse', () =>
    expect(lireContenu({ clients: [{ ...nouveauClient('s', '2026-12-24'), adresse: '12 Rue Inventée' }] }).clients).toHaveLength(1))
  it('ne laisse rien lire sans le mot de passe', () => {
    expect(texte).not.toMatch(/Zoé|exemple\.fr|01 23|320000|Agent|123 456/)
    expect(Object.keys(JSON.parse(texte)).sort()).toEqual(['aide', 'donnees', 'format', 'iterations', 'iv', 'sel', 'version'])
    expect(JSON.parse(texte).iterations).toBeGreaterThanOrEqual(600_000)
  })
  it('n’est jamais deux fois le même, même avec le même contenu', async () => {
    const [un, deux] = [texte, await chiffrer(CONTENU, MDP)].map((t) => JSON.parse(t))
    for (const k of ['sel', 'iv', 'donnees']) expect(un[k]).not.toBe(deux[k])
  })
  it('refuse un mauvais mot de passe', async () => {
    for (const faux of ['', 'trois mots simple', MDP.toUpperCase()]) expect(await raison(ouvrir(texte, faux))).toBe('motDePasse')
  })
  it('accepte les différences de clavier entre appareils', async () => {
    const f = await chiffrer(CONTENU, "l'été à la plage")
    for (const variante of ["l'été à la plage".normalize('NFD'), 'l’été à la plage', " l'été à la plage "]) expect(await ouvrir(f, variante)).toEqual(CONTENU)
  })
  it('refuse un fichier modifié, y compris dans son en-tête', async () => {
    const e = JSON.parse(texte)
    const change = (s: string) => (s[0] === 'A' ? 'B' : 'A') + s.slice(1)
    for (const m of [{ donnees: change(e.donnees) }, { sel: change(e.sel) }, { iv: change(e.iv) }, { iterations: e.iterations + 1 }, { donnees: '' }])
      expect(await raison(ouvrir(JSON.stringify({ ...e, ...m }), MDP))).toBe('motDePasse')
  })
  it('reconnaît un fichier étranger ou tronqué avant de demander le mot de passe', async () => {
    const e = JSON.parse(texte)
    for (const t of ['', 'bonjour', 'null', '[]', '{}', texte.slice(0, -5), JSON.stringify({ ...e, donnees: 3 }), JSON.stringify({ ...e, sel: '***' }), JSON.stringify({ ...e, version: 'x' }),
      JSON.stringify({ ...e, iterations: 0 }), JSON.stringify({ ...e, iterations: 1e12 }), JSON.stringify({ ...e, iterations: 1.5 })]) {
      expect(() => reconnaitre(t)).toThrow(ErreurSauvegarde)
      expect(await raison(ouvrir(t, MDP))).toBe('etranger')
    }
  })
  it('signale un fichier créé par une version plus récente', async () =>
    expect(await raison(ouvrir(JSON.stringify({ ...JSON.parse(texte), version: 2 }), MDP))).toBe('version'))
  it('supporte les ajouts d’une messagerie autour du texte', async () =>
    expect(await ouvrir(`\ufeff${texte.replace(/\n/g, '\r\n')}\r\n`, MDP)).toEqual(CONTENU))
  it('ouvre toujours un fichier de la première version', async () => {
    const c = await ouvrir(TEMOIN, "l'été à la plage")
    expect(c.clients).toEqual([{ id: 'temoin1', nom: 'Zoé Témoin', telephone: '01 23 45 67 89', email: 'zoe@exemple.fr', adresse: '', projet: 'vendre', dossiers: { vendre: { prix: 320_000, honoraires: 5 } }, ouvertLe: '2026-12-24', modifieLe: 1_782_000_000_000 }])
    expect(c.profil).toEqual({ ...PROFIL_VIDE, nom: 'Agent Exemple', couleur: 'vert', ei: false })
    expect([c.personnel, c.marche, c.masquees]).toEqual([{ part: 80 }, MARCHE_DEFAUT, ['viager']])
  })
  it('prévient quand le navigateur ne sait pas chiffrer', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    try {
      expect(await raison(chiffrer(CONTENU, MDP))).toBe('navigateur')
      expect(await raison(ouvrir(texte, MDP))).toBe('navigateur')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('contenu relu', () => {
  it('écarte ce qui est abîmé, sans perdre le reste', () => {
    const c = lireContenu({ clients: [{ id: 'a', nom: 'A' }, 3, { nom: 'sans id' }, { id: '' }], profil: 4, personnel: { part: 'x', tmi: 30 }, marche: [], masquees: ['viager', 2] })
    expect(c.clients.map((x) => x.id)).toEqual(['a'])
    expect([c.profil, c.personnel, c.marche, c.masquees]).toEqual([PROFIL_VIDE, { tmi: 30 }, MARCHE_DEFAUT, ['viager']])
    expect(lireContenu(null)).toEqual({ clients: [], profil: PROFIL_VIDE, personnel: {}, marche: MARCHE_DEFAUT, masquees: [] })
  })
  it('laisse les fiches vierges de côté', () =>
    expect(lireContenu({ clients: [nouveauClient('v', '2026-12-24'), fiche('a', 1)] }).clients.map((c) => c.id)).toEqual(['a']))
  it('compare les réglages', () => {
    expect(sansReglages(lireContenu(null))).toBe(true)
    for (const m of [{ profil: CONTENU.profil }, { personnel: { part: 80 } }, { marche: CONTENU.marche }, { masquees: ['viager'] }]) {
      const c = { ...lireContenu(null), ...m }
      expect(sansReglages(c)).toBe(false)
      expect(memesReglages(c, lireContenu(null))).toBe(false)
      expect(memesReglages(c, { ...c, clients: CONTENU.clients })).toBe(true)
    }
    // L'ordre dans lequel les chiffres ont été saisis ne compte pas.
    expect(memesReglages({ ...CONTENU, personnel: { part: 80, tmi: 30 }, masquees: ['a', 'b'] }, { ...CONTENU, personnel: { tmi: 30, part: 80 }, masquees: ['b', 'a'] })).toBe(true)
  })
})

describe('réunion des fiches de deux appareils', () => {
  const ici = [fiche('ancienne', 10), fiche('recente', 50), fiche('pareille', 30), fiche('ici', 5)]
  const fichier = [fiche('ancienne', 20, { nom: 'Corrigée' }), fiche('recente', 40, { nom: 'Dépassée' }), fiche('pareille', 30, { ouvertLe: '2026-12-31' }), fiche('nouvelle', 1)]
  const ids = (l: Client[]) => l.map((c) => c.id)

  it('annonce ce qui va changer', () => {
    const b = comparer(ici, fichier)
    expect(Object.fromEntries(Object.entries(b).map(([k, l]) => [k, ids(l)]))).toEqual({ ajouts: ['nouvelle'], majs: ['ancienne'], gardees: ['recente'], identiques: ['pareille'] })
  })
  it('garde toujours la version la plus récente et ne supprime rien', () => {
    const r = fusionner(ici, fichier)
    expect(ids(r).sort()).toEqual(['ancienne', 'ici', 'nouvelle', 'pareille', 'recente'])
    const nom = (id: string) => r.find((c) => c.id === id)!.nom
    expect([nom('ancienne'), nom('recente')]).toEqual(['Corrigée', 'Client recente'])
  })
  it('donne le même résultat dans les deux sens, et rien de plus la seconde fois', () => {
    const tri = (l: Client[]) => [...l].sort((a, b) => a.id.localeCompare(b.id)).map((c) => ({ ...c, ouvertLe: '' }))
    const r = fusionner(ici, fichier)
    expect(tri(fusionner(fichier, ici))).toEqual(tri(r))
    expect(fusionner(r, fichier)).toEqual(r)
  })
  it('ne compte qu’une fois une fiche répétée dans le fichier', () => {
    const double = [fiche('x', 1), fiche('x', 9, { nom: 'Dernière' })]
    expect(comparer([], double).ajouts).toHaveLength(1)
    expect(fusionner([], double)).toEqual([double[1]])
  })
  it('part de fiches vides', () => {
    expect(fusionner([], fichier)).toEqual(fichier)
    expect(fusionner(ici, [])).toEqual(ici)
  })
})

describe('repères', () => {
  it('compte les fiches modifiées depuis la dernière sauvegarde', () => {
    const l = [fiche('a', 10), fiche('b', 20), nouveauClient('v', '2026-12-24')]
    expect([0, 10, 20].map((le) => aSauvegarder(l, le))).toEqual([2, 1, 0])
  })
  it('compte une ancienne fiche, sans date de modification, comme jamais sauvegardée', () =>
    expect(aSauvegarder([fiche('a', 0)], 0)).toBe(1))
  it('demande un mot de passe assez long', () => {
    for (const [m, ok] of [['', false], ['court', false], ['   onze cars   ', false], ['douze lettre', true], [MDP, true]] as const) expect(motDePasseValide(m)).toBe(ok)
  })
  it('nomme le fichier par sa date, sans nom de client', () => expect(nomSauvegarde('2026-12-24')).toBe('calculette-immo-2026-12-24.txt'))
  it('date la dernière modification de chaque fiche', () => {
    expect(nouveauClient('a', '2026-12-24').modifieLe).toBe(0)
    expect(lireClients([{ id: 'a', modifieLe: 5 }, { id: 'b', modifieLe: 'x' }, { id: 'c' }, { id: 'd', modifieLe: -1 }]).map((c) => c.modifieLe)).toEqual([5, 0, 0, 0])
  })
})
