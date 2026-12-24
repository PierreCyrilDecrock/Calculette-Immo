import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chercherAdresses, chercherDpe, chercherRisques, chercherVentes, lireAdresses, lireDpe, lireFichiers, lireLignes, lireRisques, rayonSuivant, situer, ventesPubliees, type Adresse } from './services'

const ADRESSE: Adresse = { id: '69381_0980_00040', label: '40 Rue Inventée 69001 Lyon', codeCommune: '69381', exacte: true, lat: 45.7725, lon: 4.8312 }
const JOUR = '2026-12-24'
const signal = () => new AbortController().signal

describe('lecture des réponses', () => {
  it('garde les adresses complètes, et distingue le numéro de la rue', () => {
    const f = (type: string, plus = {}) => ({ geometry: { coordinates: [4.8, 45.7] }, properties: { id: 'x', label: 'Rue', citycode: '69381', type, ...plus } })
    expect(lireAdresses({ features: [f('housenumber'), f('street'), f('street', { label: '' }), { geometry: null, properties: f('street').properties }, null] }))
      .toEqual([true, false].map((exacte) => ({ id: 'x', label: 'Rue', codeCommune: '69381', exacte, lat: 45.7, lon: 4.8 })))
    for (const x of [null, [], {}, 'a']) expect(lireAdresses(x)).toEqual([])
  })
  it('remplace un texte absent par du vide, sans inventer de chiffre', () => {
    const [l] = lireLignes([{ id_mutation: '2025-1', adresse_numero: 12, adresse_suffixe: null, valeur_fonciere: '280000', surface_terrain: null, latitude: 45.7 }])
    expect(l).toMatchObject({ id_mutation: '2025-1', adresse_numero: '12', adresse_suffixe: '', valeur_fonciere: null, surface_terrain: null, latitude: 45.7, type_local: '' })
  })
  it('choisit les fichiers des trois dernières années, sans le fichier unique ni un fichier non consultable', () => {
    const r = (id: string, title: string, table = 'x') => ({ id, title, extras: { 'analysis:parsing:parsing_table': table } })
    const l = lireFichiers({ resources: [
      r('a', 'DVF 2021 (2nd semestre)'), r('b', 'DVF 2023'), r('c', 'DVF 2024'), r('d', 'DVF 2025'), r('e', 'DVF 2026 (1er semestre)'),
      r('f', 'DVF juillet 2021 - juin 2026 - fichier unique'), r('g', 'DVF 2026 (2nd semestre)', ''), { title: 'DVF 2026' },
    ] })
    expect(l.map((f) => f.id)).toEqual(['c', 'd', 'e'])
    expect(lireFichiers({})).toEqual([])
  })
  it('écarte les DPE remplacés, périmés ou d’immeuble', () => {
    const r = (numero_dpe: string, plus = {}) => ({ numero_dpe, etiquette_dpe: 'D', type_batiment: 'appartement', date_etablissement_dpe: '2024-05-02', date_fin_validite_dpe: '2034-05-01', surface_habitable_logement: 55.5, ...plus })
    const l = lireDpe({ results: [
      r('ancien'), r('nouveau', { numero_dpe_remplace: 'ancien', date_etablissement_dpe: '2026-02-01', etiquette_dpe: 'C', complement_adresse_logement: ' 3e gauche ', type_energie_principale_chauffage: 'Électricité' }),
      r('périmé', { date_fin_validite_dpe: '2026-12-23' }), r('dernier jour', { date_fin_validite_dpe: JOUR }), r('immeuble', { type_batiment: 'immeuble' }), r('sans classe', { etiquette_dpe: null }),
    ] }, JOUR)
    expect(l.map((x) => x.numero)).toEqual(['nouveau', 'dernier jour'])
    expect(l[0]).toEqual({ numero: 'nouveau', classe: 'C', type: 'appartement', date: '2026-02-01', surface: 55.5, situation: '3e gauche', electrique: true })
    expect(l[1].electrique).toBe(false)
  })
})

it.each([['Bâtiment: , Etage: 5, Porte:', 'Etage: 5'], ['Etage 1; Porte Gauche', 'Etage 1, Porte Gauche'], ['3 EME ETAGE A GAUCHE', '3 EME ETAGE A GAUCHE'], [null, ''], ['Porte:', '']])(
  'situe le logement : %s', (brut, net) => expect(situer(brut)).toBe(net))

describe('risques', () => {
  const risque = (libelle: string, commune: string | null, adresse: string | null, specifique: string | null = null) => ({ libelle, present: commune !== null, libelleStatutCommune: commune, libelleStatutAdresse: adresse, specifique })
  const reponse = {
    url: 'https://www.georisques.gouv.fr/mes-risques/rapport2?lon=4',
    risquesNaturels: {
      argile: risque('Argiles', 'Risque Existant - modéré', 'Risque Existant - faible'), feu: risque('Feu', 'Risque Existant', 'Risque Existant', 'Débroussaillement obligatoire'),
      nappe: risque('Nappe', 'Risque Existant', 'Risque non Connu'), terrain: risque('Terrain', 'Risque Existant - important', 'Risque Inconnu'), volcan: risque('Volcan', null, null),
    },
    risquesTechnologiques: { icpe: risque('Industrie', 'Risque Concerne', 'Risque non Concerne'), sols: risque('Sols', 'Risque Concerne', 'Risque Concerne') },
  }
  it('ne confond pas « non connu » et « non concerné »', () => {
    const r = lireRisques(reponse)
    expect(r.adresse).toEqual([{ nom: 'Argiles', niveau: 'faible', precision: '' }, { nom: 'Feu', niveau: '', precision: 'Débroussaillement obligatoire' }, { nom: 'Sols', niveau: '', precision: '' }])
    expect(r.inconnus.map((x) => [x.nom, x.niveau])).toEqual([['Nappe', ''], ['Terrain', 'important']])
    expect(r.ailleurs.map((x) => x.nom)).toEqual(['Industrie'])
    expect(r.rapport).toBe(reponse.url)
  })
  it('n’ouvre qu’un rapport du site officiel', () => expect(lireRisques({ ...reponse, url: 'https://exemple.fr/?www.georisques.gouv.fr/' }).rapport).toBe(''))
  it('refuse une réponse vide plutôt que d’annoncer aucun risque', async () => {
    vi.stubGlobal('fetch', async () => Response.json({}))
    await expect(chercherRisques(ADRESSE, signal())).rejects.toThrow('incomplète')
  })
})

describe('élargissement', () => {
  it('avance de deux crans dans un secteur vide, et s’arrête au dernier', () => {
    expect([300, 500, 1_000, 2_000, 5_000].map((r) => rayonSuivant(r, 0))).toEqual([1_000, 2_000, 5_000, 5_000, undefined])
  })
  it('avance moins vite, puis plus du tout, dans un secteur dense', () => {
    // 1 000 lignes à 300 m en annoncent 1 960 à 500 m et 5 760 à 1 km.
    expect(rayonSuivant(300, 1_000)).toBe(1_000)
    expect(rayonSuivant(300, 4_000)).toBe(500)
    expect(rayonSuivant(300, 9_000)).toBeUndefined()
  })
})

describe('appels', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 }) })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const suite = (...reponses: (() => Response)[]) => {
    const f = vi.fn(async (..._: unknown[]) => {
      const r = reponses[Math.min(f.mock.calls.length, reponses.length) - 1]
      return r()
    })
    vi.stubGlobal('fetch', f)
    return f
  }
  const coupure = () => { throw new TypeError('fetch failed') }
  const url = (f: ReturnType<typeof suite>, i = 0) => new URL(String(f.mock.calls[i][0]))

  it('réessaie après une coupure ou une panne', async () => {
    const f = suite(coupure, () => new Response('', { status: 503 }), () => Response.json({ features: [] }))
    expect(await chercherAdresses('12 rue', signal())).toEqual([])
    expect(f).toHaveBeenCalledTimes(3)
  })
  it('abandonne après trois essais, et tout de suite si la demande est refusée', async () => {
    let f = suite(coupure)
    await expect(chercherAdresses('12 rue', signal())).rejects.toThrow('fetch failed')
    expect(f).toHaveBeenCalledTimes(3)
    f = suite(() => new Response('', { status: 400 }))
    await expect(chercherAdresses('12 rue', signal())).rejects.toThrow('400')
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('ne réessaie pas une recherche abandonnée', async () => {
    const f = suite(coupure)
    await expect(chercherAdresses('12 rue', AbortSignal.abort())).rejects.toThrow()
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('n’envoie que l’adresse ou la position', async () => {
    const f = suite(() => Response.json({ results: [], risquesNaturels: {} }))
    await chercherAdresses(' 12 rue des Lilas ', signal())
    await chercherDpe(ADRESSE, JOUR, signal())
    await chercherRisques(ADRESSE, signal())
    expect(url(f, 0).searchParams.get('q')).toBe('12 rue des Lilas')
    expect(url(f, 1).searchParams.get('qs')).toBe('identifiant_ban:"69381_0980_00040"')
    expect(url(f, 2).searchParams.toString()).toBe('latlon=4.8312%2C45.7725')
  })
  it('élargit la recherche de ventes jusqu’à en trouver assez, puis se souvient des lignes', async () => {
    const vente = (i: number, metres: number) => ({
      id_mutation: `m${i}`, date_mutation: '2026-02-01', numero_disposition: '000001', nature_mutation: 'Vente', valeur_fonciere: 280_000, id_parcelle: `p${i}`,
      type_local: 'Appartement', surface_reelle_bati: 70, latitude: ADRESSE.lat + metres / 111_195, longitude: ADRESSE.lon,
    })
    const f = vi.fn(async (u: string) => {
      if (u.startsWith('https://www.data.gouv.fr')) return Response.json({ resources: [{ id: 'f26', title: 'DVF 2026', extras: { 'analysis:parsing:parsing_table': 'x' } }] })
      const nord = Number(new URL(u).searchParams.get('latitude__less'))
      return Response.json(Array.from({ length: 9 }, (_, i) => vente(i, 250 + i * 80)).filter((v) => v.latitude <= nord))
    })
    vi.stubGlobal('fetch', f)
    const r = await chercherVentes({ ...ADRESSE, type: 'appartement', surface: 70 }, JOUR, signal())
    expect(r.depuis).toBe(2026)
    expect(r.secteur).toMatchObject({ rayon: 1_000, median: 4_000 })
    expect(r.secteur!.ventes).toHaveLength(9)
    const p = new URL(f.mock.calls[1][0]).searchParams
    expect(p.get('code_departement__exact')).toBe('69')
    expect(p.get('columns')).toContain('valeur_fonciere')
    expect(f).toHaveBeenCalledTimes(3)
    await chercherVentes({ ...ADRESSE, type: 'appartement', surface: 75 }, JOUR, signal())
    expect(f).toHaveBeenCalledTimes(3)
  })
})

it('sait où les ventes ne sont pas publiées', () => {
  expect(['67482', '68066', '57463', '97611', '69381', '97411'].map((codeCommune) => ventesPubliees({ ...ADRESSE, codeCommune }))).toEqual([false, false, false, false, true, true])
})
