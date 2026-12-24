import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { AffichageContexte } from '../affichage'
import { Accueil, Page, resume } from '../App'
import * as B from '../calc/baremes'
import { SOURCES, type CleSource, type Source } from '../calc/sources'
import { Reglages } from '../Reglages'
import { DEFAUT, DossierContexte, type Dossier } from '../dossier'
import { OUTILS } from '.'
import { CATEGORIES } from './type'

beforeAll(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))

const rendre = (d: Dossier, noeud: React.ReactNode) =>
  renderToStaticMarkup(<DossierContexte.Provider value={{ d, modifier: () => {}, effacer: () => {} }}>{noeud}</DossierContexte.Provider>)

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
  'crédit supérieur au prix': { capitalDu: 5_000_000, tauxPret: 0 },
  'logement à rénover, tout en bas': { etat: -15, etage: -15, dpe: 'G', ajustement: -25, surface: 9 },
  'maison sans défaut': { typeBien: 'maison', dpe: 'A', etat: 10, exterieur: 7, stationnement: 5, ajustement: 25 },
  'prix de comparaison plus élevé': { prixCompare: 900_000, menage: 'seul' },
  'prix identiques': { prixCompare: DEFAUT.prix },
  'loyer très bas, placement élevé': { loyerActuel: 200, placement: 15, evolutionPrix: -3 },
  'loyer très haut': { loyerActuel: 100_000 },
  'PTZ ancien hors zone': { logementPTZ: 'ancien', zone: 'A' },
  'PTZ ancien sans travaux': { logementPTZ: 'ancien', zone: 'C', travauxPTZ: 0 },
  'PTZ ancien éligible': { logementPTZ: 'ancien', zone: 'B2', prixPTZ: 120_000 },
  'PTZ, revenus trop élevés': { revenuFiscal: 5_000_000, personnes: 15 },
  'PTZ sans différé': { revenuFiscal: 33_000, personnes: 1, prixPTZ: 150_000 },
  'baisse de taux sous zéro': { ecartTaux: -2, taux: 0.5 },
  'taux stable': { ecartTaux: 0 },
  'relais en franchise totale': { franchiseTotale: true, moisRelais: 24, tauxRelais: 15, quotiteRelais: 80 },
  'DPE sans gain': { dpeActuel: 'A', dpeVise: 'G', travauxDpe: 0 },
  'une seule classe gagnée': { dpeActuel: 'G', dpeVise: 'F', idf: true },
  'loyers au-delà des plafonds': { loyer: 100_000, tmiFoyer: 45, distribuer: false },
  'courte durée vide': { occupation: 0, residencePrincipaleLouee: true, menageSejour: 2_000 },
  'revente à perte': { reventeAR: 20_000, travauxAR: 10_000_000 },
  'revente par un particulier': { marchand: false, tvaRevente: 'totale' },
  'revente avec TVA sur la marge': { tvaRevente: 'marge', margeCible: 0 },
  'viager libre, très âgé': { viagerOccupe: false, age: 90, bouquet: 100, tauxTechnique: 0 },
  'viager à deux': { couple: true, sexe: 'homme', age: 60, sexeConjoint: 'homme', ageConjoint: 90, loyerViager: 50_000 },
  'soulte de concubins': { separation: false, partSortant: 99, capitalDu: 0 },
  'une vente qui ne rapporte rien': { fraisDossierVente: 50_000 },
  'objectif au-delà du plafond': { revenuVise: 1_000_000, mandatsVendus: 5, estimationsGagnees: 5 },
  'bien reçu, exonéré': { origine: 'donation', exoneration: 'retraite', fraisAcquisition: 0 },
  'meublé amorti, vendu à perte': { amortissementsDeduits: 300_000, prix: 100_000 },
  'garantie très chère': { garantie: 3, fraisDossier: 50_000, revenus: 1_000 },
  'prix haut sans baisse, vente immédiate': { prixHautBaisse: false, delaiHaut: 1, delaiJuste: 1, delaiBas: 1, ecartHaut: 0, ecartBas: 0 },
  'attente interminable': { delaiHaut: 2_000, negoHaut: 40, interets: 20_000 },
  'trois offres, dont une sans apport ni revenus connus': { nbOffres: 3, offre1Apport: 0, offre1Revenus: 0, offre1Financement: 'aucun' },
  'offres sans aucun justificatif': { offre1Financement: 'aucun', offre2Financement: 'aucun' },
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
    const rendezVous = ['ventesSecteur', 'dpeAdresse', 'risquesAdresse']
    expect(new Set([...OUTILS.flatMap((o) => o.sources), ...rendezVous])).toEqual(new Set(Object.keys(SOURCES)))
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

describe('réglages', () => {
  const avec = (masquees: string[], noeud: React.ReactNode) =>
    rendre(DEFAUT, <AffichageContexte.Provider value={{ masquees, regler: () => {} }}>{noeud}</AffichageContexte.Provider>)
  const toutes = OUTILS.map((o) => o.id)

  it('propose les 26 calculettes, réparties par famille', () => {
    expect(OUTILS).toHaveLength(26)
    const html = avec([], <Reglages />)
    expect(html.split('role="switch"')).toHaveLength(26 + CATEGORIES.length + 1)
    expect(html).toContain('26 sur 26')
  })
  it("retire de l'accueil et des suggestions une calculette masquée", () => {
    expect(avec(['viager'], <Accueil />)).not.toContain('href="#viager"')
    expect(avec(['viager'], <Accueil />)).toContain('href="#rachat-soulte"')
    expect(avec(['plus-value'], <Page outil={OUTILS[0]} />)).not.toContain('href="#plus-value"')
  })
  it('masque une famille vide, et guide quand tout est masqué', () => {
    expect(avec(['viager', 'rachat-soulte'], <Accueil />)).not.toContain('famille-particulier')
    const vide = avec(toutes, <Accueil />)
    expect(vide).toContain('Choisir mes calculettes')
    expect(vide).not.toContain('class="tuile')
  })
  it('reste juste si une ancienne calculette masquée a disparu', () =>
    expect(avec(['inconnue'], <Accueil />)).not.toContain('masquée'))
})

describe('un barème modifié change un résultat : la calculette doit en citer la source', () => {
  const VARIANTES: Partial<Dossier>[] = [
    {}, { primo: true }, { residencePrincipale: false, annees: 3 }, { marchand: true }, { marchand: false }, { logementPTZ: 'ancien' }, { versementLiberatoire: true }, { neuf: true },
  ]
  const releve = (o: (typeof OUTILS)[number]) => VARIANTES.map((v) => {
    const r = o.resultat({ ...DEFAUT, ...v })
    return [r.valeur, r.phrase, ...r.faits.map((f) => f.valeur)]
  })
  // Chaque entrée fausse un barème, puis le rétablit.
  const bouger = <T extends object>(objet: T, cle: keyof T, valeur: unknown) => () => {
    const avant = objet[cle]
    objet[cle] = valeur as T[keyof T]
    return () => { objet[cle] = avant }
  }
  it.each([
    ['droits', bouger(B.DMTO, 'tauxCourant', 9)],
    ['emoluments', bouger(B.EMOLUMENTS[3], 'taux', 9)],
    ['emolumentsPartage', bouger(B.EMOLUMENTS_PARTAGE[3], 'taux', 9)],
    ['effort', bouger(B.HCSF, 'effortMax', 20)],
    ['impotPV', bouger(B.PLUS_VALUE, 'impot', 40)],
    ['cotisations', bouger(B.MICRO, 'formation', 9)],
    ['ptzMontant', bouger(B.PTZ, 'quotites', { collectif: [9, 9, 9, 9], maison: [9, 9, 9, 9], ancien: [9, 9, 9, 9] })],
    ['maPrimeRenov', bouger(B.RENOVATION, 'taux', [9, 9, 9, 9])],
    ['prelevementsSociaux', bouger(B.LOYERS, 'sociauxBic', 40)],
  ] as [CleSource, () => () => void][])('%s', (source, fausser) => {
    const avant = OUTILS.map((o) => JSON.stringify(releve(o)))
    const retablir = fausser()
    try {
      const touchees = OUTILS.filter((o, i) => JSON.stringify(releve(o)) !== avant[i])
      expect(touchees.length).toBeGreaterThan(0)
      expect(touchees.filter((o) => !o.sources.includes(source)).map((o) => o.id)).toEqual([])
    } finally {
      retablir()
    }
  })
})
