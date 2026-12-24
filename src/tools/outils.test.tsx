import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Accueil, Page, resume } from '../App'
import { SOURCES, type Source } from '../calc/sources'
import { DEFAUT, DossierContexte, type Dossier } from '../dossier'
import { OUTILS } from '.'
import { CATEGORIES } from './type'

beforeAll(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))

const rendre = (d: Dossier, noeud: React.ReactNode) =>
  renderToStaticMarkup(<DossierContexte.Provider value={{ d, modifier: () => {} }}>{noeud}</DossierContexte.Provider>)

/** Des dossiers volontairement extrêmes : aucun ne doit produire de résultat illisible. */
const CAS: Record<string, Partial<Dossier>> = {
  exemple: {},
  'taux et assurance à zéro': { taux: 0, assurance: 0 },
  'achat comptant': { apport: 5_000_000, apportLoc: 5_000_000 },
  'crédits supérieurs à la capacité': { credits: 50_000 },
  'premier achat dans le neuf': { neuf: true, primo: true },
  'mobilier plus cher que le bien': { mobilier: 500_000, prix: 50_000 },
  'détention très longue': { annees: 99, achat: 0 },
  'marché en hausse': { evolution: 5, interets: 0, chargesMois: 0, fonciere: 0 },
  'bien toujours vide': { vacance: 12, loyer: 100 },
  'honoraires nuls': { honoraires: 0, chargeAcquereur: true },
  'plafond de micro-entreprise dépassé': { ventes: 200, versementLiberatoire: false, tmi: 41 },
  'offre au prix': { offre: DEFAUT.prix },
  'net vendeur imposé': { sens: 'net', chargeAcquereur: true },
}

describe.each(OUTILS)('$titre', (outil) => {
  it.each(Object.entries(CAS))('reste lisible : %s', (_, cas) => {
    const d = { ...DEFAUT, ...cas }
    expect(Number.isFinite(outil.resultat(d).valeur)).toBe(true)
    for (const sortie of [rendre(d, <Page outil={outil} />), resume(outil, d)])
      expect(sortie).not.toMatch(/NaN|Infinity|undefined|∞/)
  })
  it('remet à zéro les champs de sa famille', () => {
    expect(outil.cles.length).toBeGreaterThan(0)
    expect(outil.cles.every((c) => c in DEFAUT)).toBe(true)
  })
})

describe('sources', () => {
  it('justifie chaque calculette, sans source inutilisée', () => {
    for (const o of OUTILS) expect(o.sources.length).toBeGreaterThan(0)
    expect(new Set(OUTILS.flatMap((o) => o.sources))).toEqual(new Set(Object.keys(SOURCES)))
  })
  it.each(Object.values(SOURCES) as Source[])('$titre : règle rédigée et lien sécurisé', (s) => {
    expect(s.regle.length).toBeGreaterThan(20)
    if (s.lien) expect(s.lien.url).toMatch(/^https:\/\//)
    if (s.extrait) expect(s.lien).toBeDefined()
  })
})

describe('accueil', () => {
  it('présente chaque calculette une seule fois, avec une adresse unique', () => {
    const html = rendre(DEFAUT, <Accueil />)
    for (const o of OUTILS) expect(html.split(`href="#${o.id}"`)).toHaveLength(2)
    for (const c of CATEGORIES) expect(OUTILS.some((o) => o.categorie === c.id)).toBe(true)
  })
})
