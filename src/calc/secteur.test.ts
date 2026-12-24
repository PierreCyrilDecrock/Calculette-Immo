import { describe, expect, it } from 'vitest'
import { cadre, departementDe, distance, ecartAuSecteur, ECART_SURFACE, mediane, regrouper, SANS_VENTES, ventesAutour, VENTES_VOULUES, type LigneDvf, type VenteReelle } from './secteur'

const LYON = { lat: 45.7676, lon: 4.8357 }
/** Un point à tant de mètres au nord. */
const auNord = (m: number) => ({ lat: LYON.lat + (m / 6_371_008.8) * (180 / Math.PI), lon: LYON.lon })

describe('distance', () => {
  it('retrouve Paris Notre-Dame – Lyon Bellecour, environ 392 km', () => {
    expect(distance({ lat: 48.853, lon: 2.3499 }, { lat: 45.7578, lon: 4.832 }) / 1000).toBeCloseTo(391.6, -1)
  })
  it('vaut un degré de méridien : 111,195 km', () => expect(distance({ lat: 45, lon: 3 }, { lat: 46, lon: 3 })).toBeCloseTo(111_195, 0))
  it('est nulle sur place, et la même dans les deux sens', () => {
    expect(distance(LYON, LYON)).toBe(0)
    expect(distance(LYON, auNord(800))).toBeCloseTo(distance(auNord(800), LYON), 6)
  })
  it.each([100, 500, 5_000])('retrouve %s m vers le nord', (m) => expect(distance(LYON, auNord(m))).toBeCloseTo(m, 3))
})

describe('cadre', () => {
  it.each([LYON, { lat: -21.1, lon: 55.5 }, { lat: 4.9, lon: -52.3 }])('contient le cercle entier autour de %o', (c) => {
    const b = cadre(c, 1_000)
    for (const p of [{ lat: b.nord, lon: c.lon }, { lat: b.sud, lon: c.lon }, { lat: c.lat, lon: b.est }, { lat: c.lat, lon: b.ouest }])
      expect(distance(c, p)).toBeCloseTo(1_000, 0)
    expect(b.sud).toBeLessThan(b.nord)
    expect(b.ouest).toBeLessThan(b.est)
  })
})

describe('médiane', () => {
  it.each([[[3], 3], [[5, 1, 3], 3], [[4, 1, 3, 2], 2.5]])('de %j : %s', (l, m) => expect(mediane(l)).toBe(m))
  it('ne change pas la liste reçue', () => {
    const l = [3, 1, 2]
    mediane(l)
    expect(l).toEqual([3, 1, 2])
  })
})

const ligne = (m: Partial<LigneDvf> = {}): LigneDvf => ({
  id_mutation: '2025-1', date_mutation: '2025-06-15', numero_disposition: '000001', nature_mutation: 'Vente', valeur_fonciere: 280_000,
  adresse_numero: '12', adresse_suffixe: '', adresse_nom_voie: 'RUE INVENTEE', id_parcelle: '69381000AM0036', lot1_numero: '11',
  type_local: 'Appartement', surface_reelle_bati: 70, nombre_pieces_principales: 3, nature_culture: '', surface_terrain: null, longitude: LYON.lon, latitude: LYON.lat, ...m,
})
const cave = (m: Partial<LigneDvf> = {}) => ligne({ type_local: 'Dépendance', lot1_numero: '24', surface_reelle_bati: null, nombre_pieces_principales: 0, ...m })

describe('reconstitution des ventes', () => {
  it('compte une fois le prix d’un appartement vendu avec sa cave et son garage', () => {
    expect(regrouper([cave(), ligne(), cave({ lot1_numero: '31' })])).toEqual([{
      id: '2025-1', date: '2025-06-15', prix: 280_000, surface: 70, type: 'appartement', pieces: 3, terrain: 0, dependance: true, adresse: '12 RUE INVENTEE', ...LYON,
    }])
  })
  it('compte une fois une maison répétée pour chaque nature de terrain, et additionne ces terrains', () => {
    const maison = { type_local: 'Maison', surface_reelle_bati: 143, nombre_pieces_principales: 6, lot1_numero: '' }
    const [v, ...reste] = regrouper([
      ligne({ ...maison, nature_culture: 'jardins', surface_terrain: 1_286 }), ligne({ ...maison, nature_culture: 'sols', surface_terrain: 155 }),
      cave({ nature_culture: 'jardins', surface_terrain: 1_286 }), cave({ nature_culture: 'sols', surface_terrain: 155 }),
    ])
    expect(reste).toEqual([])
    expect(v).toMatchObject({ type: 'maison', surface: 143, terrain: 1_441, dependance: true })
  })
  it('ajoute le terrain vendu sur une autre parcelle', () => {
    const maison = { type_local: 'Maison', nature_culture: 'sols', surface_terrain: 200 }
    expect(regrouper([ligne(maison), ligne({ type_local: '', surface_reelle_bati: null, id_parcelle: 'B', nature_culture: 'sols', surface_terrain: 200 })])[0].terrain).toBe(400)
  })
  it('sépare deux ventes', () => expect(regrouper([ligne(), ligne({ id_mutation: '2025-2', valeur_fonciere: 190_000 })]).map((v) => v.prix)).toEqual([280_000, 190_000]))
  it('garde le suffixe du numéro, et se passe d’un numéro absent', () => {
    expect(regrouper([ligne({ adresse_suffixe: 'B' })])[0].adresse).toBe('12B RUE INVENTEE')
    expect(regrouper([ligne({ adresse_numero: '' })])[0].adresse).toBe('RUE INVENTEE')
  })
  it.each<[string, LigneDvf[]]>([
    ['deux appartements', [ligne(), ligne({ lot1_numero: '12', surface_reelle_bati: 45 })]],
    ['deux appartements identiques, sans numéro de lot', [ligne({ lot1_numero: '' }), ligne({ lot1_numero: '' })]],
    ['un appartement et un commerce', [ligne(), ligne({ type_local: 'Local industriel. commercial ou assimilé', lot1_numero: '1' })]],
    ['un appartement et une maison', [ligne(), ligne({ type_local: 'Maison', lot1_numero: '' })]],
    ['deux dispositions au même acte', [ligne(), cave({ numero_disposition: '000002' })]],
    ['un garage seul', [cave()]],
    ['une vente sur plan', [ligne({ nature_mutation: "Vente en l'état futur d'achèvement" })]],
    ['une vente aux enchères', [ligne({ nature_mutation: 'Adjudication' })]],
    ['un prix absent', [ligne({ valeur_fonciere: null })]],
    ['un prix nul', [ligne({ valeur_fonciere: 0 })]],
    ['une surface absente', [ligne({ surface_reelle_bati: null })]],
    ['une surface de moins de 9 m²', [ligne({ surface_reelle_bati: 8 })]],
    ['une latitude absente', [ligne({ latitude: null })]],
    ['une longitude absente', [ligne({ longitude: null })]],
    ['aucune ligne', []],
  ])('écarte : %s', (_, lignes) => expect(regrouper(lignes)).toEqual([]))
  it('accepte un nombre de pièces inconnu', () => expect(regrouper([ligne({ nombre_pieces_principales: null })])[0].pieces).toBe(0))
})

const vente = (m: number, plus: Partial<VenteReelle> = {}): VenteReelle =>
  ({ id: `v${m}`, date: '2026-01-10', prix: 280_000, surface: 70, type: 'appartement', pieces: 3, terrain: 0, dependance: false, adresse: '', ...auNord(m), ...plus })
const bien = { ...LYON, type: 'appartement' as const, surface: 70 }
const JOUR = '2026-12-24'
const serie = (nombre: number, debut: number, pas = 10) => Array.from({ length: nombre }, (_, i) => vente(debut + i * pas))

describe('ventes autour du bien', () => {
  it('s’arrête au plus petit cercle qui en compte assez', () => {
    const s = ventesAutour([...serie(VENTES_VOULUES, 100), ...serie(20, 600)], bien, JOUR)!
    expect(s.rayon).toBe(300)
    expect(s.ventes).toHaveLength(VENTES_VOULUES)
  })
  it('élargit quand il en manque une', () => {
    const s = ventesAutour([...serie(VENTES_VOULUES - 1, 100), vente(900)], bien, JOUR)!
    expect(s.rayon).toBe(1_000)
    expect(s.ventes).toHaveLength(VENTES_VOULUES)
  })
  it('rend ce qu’il a au rayon maximal, et rien au-delà', () => {
    expect(ventesAutour([vente(4_900), vente(5_100)], bien, JOUR)).toMatchObject({ rayon: 5_000, median: 4_000, quartiles: [4_000, 4_000] })
    expect(ventesAutour([vente(5_100)], bien, JOUR)).toBeNull()
    expect(ventesAutour([], bien, JOUR)).toBeNull()
  })
  it('se limite aux rayons déjà chargés', () => expect(ventesAutour([vente(400)], bien, JOUR, [300])).toBeNull())
  it('ne compare que le même type de bien', () => expect(ventesAutour([vente(50, { type: 'maison' })], bien, JOUR)).toBeNull())
  it(`accepte ${ECART_SURFACE} % d'écart de surface, bornes comprises`, () => {
    expect([48, 49, 91, 92].map((surface) => ventesAutour([vente(50, { surface })], bien, JOUR) !== null)).toEqual([false, true, true, false])
  })
  it('calcule médiane et quartiles des prix au m²', () => {
    // 2 000, 3 000, 4 000, 5 000 et 6 000 € / m² pour 70 m².
    const s = ventesAutour([6, 2, 5, 3, 4].map((k, i) => vente(50 + i, { prix: k * 70_000 })), bien, JOUR)!
    expect(s.median).toBe(4_000)
    expect(s.quartiles).toEqual([3_000, 5_000])
  })
  it('interpole les quartiles', () => expect(ventesAutour([2, 3, 4, 5].map((k) => vente(50 + k, { prix: k * 70_000 })), bien, JOUR)!.quartiles).toEqual([2_750, 4_250]))
  it('écarte un prix symbolique ou démesuré, et le dit', () => {
    const s = ventesAutour([...serie(5, 50), vente(60, { id: 'bas', prix: 70_000 }), vente(61, { id: 'haut', prix: 2_800_000 })], bien, JOUR)!
    expect(s.ecartees).toBe(2)
    expect(s.ventes.map((v) => v.id)).not.toContain('bas')
    expect(s.median).toBe(4_000)
  })
  it('classe d’abord la plus proche, à surface et date égales', () =>
    expect(ventesAutour([vente(200), vente(50), vente(120)], bien, JOUR)!.ventes.map((v) => v.id)).toEqual(['v50', 'v120', 'v200']))
  it('classe d’abord la surface la plus voisine, puis la plus récente', () => {
    const ids = (l: VenteReelle[]) => ventesAutour(l, bien, JOUR)!.ventes.map((v) => v.id)
    expect(ids([vente(50, { id: 'a', surface: 88 }), vente(50, { id: 'b', surface: 71 })])).toEqual(['b', 'a'])
    expect(ids([vente(50, { id: 'a', date: '2024-02-01' }), vente(50, { id: 'b', date: '2026-02-01' })])).toEqual(['b', 'a'])
  })
  it('mesure l’écart entre trois ventes choisies et le secteur', () => {
    // Secteur : 2 000, 3 000, 4 000, 5 000 et 6 000 € / m², médiane 4 000.
    const s = ventesAutour([2, 3, 4, 5, 6].map((k) => vente(50 + k, { prix: k * 70_000 })), bien, JOUR)!
    const choisir = (...m2: number[]) => ecartAuSecteur(s.ventes.filter((v) => m2.includes(v.prixM2)), s)
    expect(choisir(4_000, 5_000, 6_000)).toBeCloseTo(25)
    expect(choisir(2_000, 3_000, 4_000)).toBeCloseTo(-25)
    expect(choisir(2_000, 4_000, 6_000)).toBe(0)
  })
  it('reste entre le prix le plus bas et le plus haut', () => {
    const l = Array.from({ length: 40 }, (_, i) => vente(i * 7, { prix: 200_000 + ((i * 7_919) % 150_000) }))
    const s = ventesAutour(l, bien, JOUR)!
    const m2 = s.ventes.map((v) => v.prixM2)
    expect(Math.min(...m2)).toBeLessThanOrEqual(s.quartiles[0])
    expect(s.quartiles[0]).toBeLessThanOrEqual(s.median)
    expect(s.median).toBeLessThanOrEqual(s.quartiles[1])
    expect(s.quartiles[1]).toBeLessThanOrEqual(Math.max(...m2))
  })
})

describe('département', () => {
  it.each([['69381', '69'], ['2A004', '2A'], ['01004', '01'], ['97411', '974'], ['97608', '976']])('%s : %s', (c, d) => expect(departementDe(c)).toBe(d))
  it('signale les territoires absents du fichier', () => expect(SANS_VENTES).toEqual(['57', '67', '68', '976']))
})
