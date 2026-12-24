import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Accueil } from './App'
import { outil } from './bilan'
import { dossierClient, nouveauClient, separer, type Client, type Projet } from './donnees'
import { DEFAUT, DossierContexte, type Dossier } from './dossier'
import { ETAT_VIDE, EtatContexte } from './etat'
import { estPrete, manquants } from './fiche'
import { incertitudesDe } from './incertitudes'
import { OBJECTIONS } from './objections'
import { clesOffre, comparer } from './offres'
import { Objections } from './pages/Objections'
import { attente } from './tools/vendeur'

beforeAll(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))

const n = (s: string) => s.replace(/\u00a0/g, ' ')
const VENTE: Partial<Dossier> = { prix: 320_000, honoraires: 5, dept: '69', interets: 350, chargesMois: 180, fonciere: 1_400 }
const dossier = (saisi: Partial<Dossier>, personnel: Partial<Dossier> = {}) => dossierClient(DEFAUT, personnel, 'vendre', saisi)

describe('stratégie de prix', () => {
  const r = (saisi: Partial<Dossier> = {}) => outil('strategie-prix').resultat({ ...DEFAUT, ...saisi })
  it("part de l'exemple vérifié à la main", () => {
    // Juste : 320 000 - 4,8 % = 304 640 ; - 5 % = 289 408 ; 101 jours à 646,67 € par mois = 2 147 €.
    expect(r().valeur).toBeCloseTo(287_260.7, 0)
    // Haut, ramené à 320 000 : - 6,5 % = 299 200 ; net 284 240 ; 220 jours = 4 677 €. Attractif : 310 400 - 2 % ; net 288 982 ; 30 jours = 638 €.
    expect(r().faits.map((f) => n(f.valeur))).toEqual(['279 563 €', '287 261 €', '288 345 €'])
    expect(n(r().phrase)).toBe('Avec ces hypothèses, partir du prix haut vous laisserait 7 698 € de moins, et du prix attractif 1 084 € de plus.')
  })
  it('ne favorise pas toujours le prix juste : un prix haut accepté sans baisse rapporte plus', () => {
    expect(n(r({ prixHautBaisse: false }).phrase)).toMatch(/prix haut vous laisserait [\d ]+ € de plus/)
    const memes = { ecartHaut: 0, ecartBas: 0, delaiHaut: 90, delaiJuste: 90, delaiBas: 90, negoHaut: 5, negoJuste: 5, negoBas: 5 }
    expect(r(memes).phrase).toMatch(/haut vous laisserait autant, et du prix attractif autant/)
  })
  it("garde les délais du mandataire d'un client à l'autre, mais pas les écarts de prix", () => {
    expect(separer({ delaiJuste: 80, negoHaut: 7, ecartHaut: 10 })).toEqual({ personnel: { delaiJuste: 80, negoHaut: 7 }, client: { ecartHaut: 10 } })
    expect(dossier(VENTE, { delaiJuste: 80 }).delaiJuste).toBe(80)
  })
  it('attend les chiffres de la fiche', () => {
    expect(estPrete(outil('strategie-prix'), dossier(VENTE), VENTE)).toBe(true)
    const { fonciere: _, ...sans } = VENTE
    expect(manquants(outil('strategie-prix'), dossier(sans), sans)).toEqual(['fonciere'])
  })
})

describe("comparateur d'offres", () => {
  const r = (saisi: Partial<Dossier> = {}) => outil('comparer-offres').resultat({ ...DEFAUT, ...saisi })
  it("préfère l'offre sûre et chiffre le risque de l'autre", () => {
    // Offre 1 : 285 000 - 3 x 646,67 = 283 060. Offre 2 : 296 400 - 4 x 646,67 = 293 813.
    expect(n(r().label)).toBe('La plus sûre : offre 1, à 300 000 €')
    expect(r().valeur).toBeCloseTo(283_060)
    expect(r().faits.map((f) => n(`${f.nom} = ${f.valeur}`))).toEqual(['Offre 1, 300 000 € : solide = 283 060 €', 'Offre 2, 312 000 € : fragile = 293 813 €'])
    const { coutEchec, seuil } = comparer(DEFAUT)
    expect(coutEchec).toBeCloseTo(attente({ ...DEFAUT, prix: 300_000 }, 5).total)
    expect(seuil).toBeCloseTo((coutEchec / (10_753.33 + coutEchec)) * 100, 3)
    expect(n(r().phrase)).toBe(`L'offre 2 laisserait 10 753 € de plus, mais elle ne vaut le risque qu'à partir de ${Math.ceil(seuil!)} % de chances d'aboutir.`)
  })
  it("le dit quand la plus sûre est aussi la mieux payée, ou qu'aucune n'est solide", () => {
    expect(r({ offre1Prix: 330_000, offre1Revenus: 9_000 }).phrase).toMatch(/à la fois la plus sûre et celle qui laisse le plus/)
    expect(r({ offre1Financement: 'aucun', offre2Financement: 'aucun' }).phrase).toMatch(/^Aucune offre n’est solide/)
  })
  it('ne compte la troisième offre que si elle est demandée', () => {
    expect(r().faits).toHaveLength(2)
    expect(r({ nbOffres: 3 }).faits).toHaveLength(3)
    expect(n(r({ nbOffres: 3, offre3Prix: 305_000 }).label)).toContain('offre 3')
  })
  it('attend les chiffres de chaque offre, sans demander les revenus d’un acheteur comptant', () => {
    const o = outil('comparer-offres')
    const offre1: Partial<Dossier> = { offre1Prix: 300_000, offre1Financement: 'comptant', offre1Vente: 'non', offre1Mois: 2 }
    const saisi = { ...VENTE, ...offre1 }
    expect(manquants(o, dossier(saisi), saisi)).toEqual(['offre2Prix', 'offre2Financement', 'offre2Vente', 'offre2Mois', 'offre2Apport', 'offre2Revenus'])
    const complet = { ...saisi, offre2Prix: 310_000, offre2Financement: 'accord', offre2Vente: 'non', offre2Mois: 3, offre2Apport: 40_000, offre2Revenus: 0 } as Partial<Dossier>
    expect(estPrete(o, dossier(complet), complet)).toBe(true)
    const trois = { ...complet, nbOffres: 3 }
    expect(manquants(o, dossier(trois), trois)).toContain('offre3Prix')
    expect(clesOffre(3).every((c) => o.cles.includes(c))).toBe(true)
  })
  it('signale une offre au prix, et le dossier d’un acheteur qui emprunte', () => {
    const ids = (saisi: Partial<Dossier> = {}) => incertitudesDe('comparer-offres', { ...DEFAUT, ...saisi }).map((i) => i.id)
    expect(ids()).toEqual(['solidite', 'acheteur'])
    expect(ids({ offre1Financement: 'comptant', offre2Financement: 'comptant' })).toEqual(['solidite'])
    expect(ids({ offre2Prix: 320_000 })).toContain('offreAuPrix')
  })
})

describe('objections', () => {
  const rep = (id: string, saisi: Partial<Dossier> = {}) => {
    const r = OBJECTIONS.find((o) => o.id === id)!.reponse({ ...DEFAUT, ...saisi })
    return { ...r, valeur: n(r.valeur), phrase: n(r.phrase), faits: r.faits.map((f) => n(f.valeur)) }
  }
  it('mènent à une calculette qui existe, avec des mots et des chiffres', () => {
    expect(new Set(OBJECTIONS.map((o) => o.id)).size).toBe(OBJECTIONS.length)
    for (const o of OBJECTIONS) {
      expect(outil(o.outil)).toBeDefined()
      expect(o.requis.length).toBeGreaterThan(0)
      expect(o.question).toMatch(/\?$/)
    }
  })
  it.each<[string, Partial<Dossier>]>([
    ['exemple', {}], ['aucune dépense', { interets: 0, chargesMois: 0, fonciere: 0 }], ['marché en hausse', { evolution: 5 }], ['prix stables', { evolution: 0 }],
    ['sans honoraires', { honoraires: 0 }], ['surenchère énorme', { surenchere: 5_000_000, prix: 50_000 }], ['deux ans', { mois: 24 }],
    ['rythmes identiques', { delaiHaut: 1, delaiJuste: 1, negoHaut: 0, negoJuste: 0 }],
  ])('restent lisibles : %s', (_, saisi) => {
    for (const o of OBJECTIONS) {
      const r = o.reponse({ ...DEFAUT, ...saisi })
      expect(o.titre({ ...DEFAUT, ...saisi }) + JSON.stringify(r)).not.toMatch(/NaN|Infinity|undefined|null|−\s?−|-\d/)
    }
  })
  it('« pas pressé » reprend le coût de l’attente', () => {
    expect(rep('pas-presse').valeur).toBe('5 806 €')
    expect(rep('pas-presse').phrase).toContain('vendre à 314 194 € aujourd\'hui')
    expect(rep('pas-presse', { evolution: 5 }).label).toContain('rapporteraient')
  })
  it('« 20 000 € de plus » montre le gain possible autant que la perte', () => {
    const r = rep('autre-agence')
    expect(r.valeur).toBe('7 698 €')
    expect(r.faits[0]).toBe('19 000 €')
    expect(r.faits[2]).toBe('119')
    const sansPerte = rep('autre-agence', { delaiHaut: 100, negoHaut: 4 })
    expect(sansPerte.label).toContain('Gain net')
    expect(sansPerte.phrase).toContain('ne ferait rien perdre')
  })
  it('« 20 000 € de plus » suppose une baisse, même si la stratégie de prix n’en prévoit pas', () =>
    expect(rep('autre-agence', { prixHautBaisse: false }).valeur).toBe('7 698 €'))
  it('« honoraires trop chers » donne le prix qui laisse autant', () => {
    const r = rep('honoraires')
    // 320 000 x 0,97 / 0,95 = 326 736,84 €.
    expect(r.phrase).toContain('326 737 €')
    expect(r.valeur).toBe('2,11 %')
    expect(r.faits).toEqual(['6 400 €', '304 000 €', '310 400 €'])
    for (const honorairesConcurrent of [5, 7]) expect(rep('honoraires', { honorairesConcurrent }).label).toContain('en votre faveur')
  })
  it('« vendre seul » reconnaît l’économie et montre ce qui l’efface', () => {
    expect(rep('seul').phrase).toContain('garder 16 000 €')
    expect(rep('seul').valeur).toBe('304 000 €')
  })
  it('« les prix vont remonter » donne la hausse qui annule les dépenses', () => {
    // 646,67 x 12 = 7 760 €, soit 2,425 % de 320 000 €.
    const r = rep('hausse', { mois: 12 })
    expect(r.valeur).toBe('2,43 %')
    expect(r.faits).toEqual(['2,43 %', '327 760 €', '7 760 €'])
    expect(r.phrase).toContain('une baisse des prix de 1,2 % pour')
    expect(rep('hausse', { interets: 0, chargesMois: 0, fonciere: 0 }).phrase).toContain('ne vous coûte rien chaque mois')
  })
})

describe('écran des objections', () => {
  const rendre = (projet: Projet | null, saisi: Partial<Dossier>, noeud = <Objections />) => {
    const client: Client | null = projet && { ...nouveauClient('a', '2026-12-24'), nom: 'Claire Martin', projet, dossiers: { [projet]: saisi } }
    return n(renderToStaticMarkup(
      <EtatContexte.Provider value={{ ...ETAT_VIDE, client, saisi }}>
        <DossierContexte.Provider value={{ d: client ? dossierClient(DEFAUT, {}, client.projet, saisi) : DEFAUT, modifier: () => {}, effacer: () => {} }}>{noeud}</DossierContexte.Provider>
      </EtatContexte.Provider>))
  }
  it('ne montre aucun chiffre d’exemple pour un client dont la fiche est incomplète', () => {
    const html = rendre('vendre', { prix: 400_000, honoraires: 5 })
    expect(html).toContain('Il manque : intérêts et assurance, charges et entretien, taxe foncière.')
    expect(html).toContain('380 000 €')
    expect(html).not.toContain('5 806 €')
    expect(html).not.toContain('320 000')
  })
  it('répond avec la fiche complète, ou avec l’exemple sans client', () => {
    expect(rendre('vendre', VENTE)).not.toContain('Il manque')
    expect(rendre('vendre', VENTE)).toContain('5 806 €')
    expect(rendre(null, {})).toContain('exemple')
  })
  it('se réserve aux vendeurs', () => {
    expect(rendre('acheter', {})).toContain('Changer de projet')
    expect(rendre('acheter', {}, <Accueil />)).not.toContain('#objections')
    expect(rendre('vendre', {}, <Accueil />)).toContain('#objections')
    expect(rendre(null, {}, <Accueil />)).toContain('#objections')
  })
})
