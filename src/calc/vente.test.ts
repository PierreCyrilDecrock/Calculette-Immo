import { describe, expect, it } from 'vitest'
import { budgetTotal, coutAttente, mensualite, netVendeur } from './moteurs'
import * as v from './vente'

const depenses = { interets: 350, charges: 180, fonciere: 1_200 } // 630 € par mois
const RIEN = { interets: 0, charges: 0, fonciere: 0 }

describe('dépenses du vendeur', () => {
  it('ramène la taxe foncière au mois', () => {
    expect(v.depensesMois(depenses)).toBe(630)
    expect(v.depensesMois(RIEN)).toBe(0)
  })
  it.each([1, 6, 24])("rejoint le coût de l'attente à prix stables, sur %s mois", (mois) =>
    expect(coutAttente({ prix: 300_000, evolutionAnnuelle: 0, ...depenses }, mois).total).toBeCloseTo(v.depensesMois(depenses) * mois))
})

describe('stratégie de prix', () => {
  const entree: v.StrategieEntree = {
    prix: 300_000, ecartHaut: 10, ecartBas: 5, baisse: true, honoraires: 5, depenses,
    haut: { jours: 365, negociation: 6 }, juste: { jours: 73, negociation: 4 }, bas: { jours: 36.5, negociation: 0 },
  }
  it('déroule un scénario, du prix affiché au net final', () => {
    // 300 000 - 4 % = 288 000 ; - 5 % = 273 600 ; 73 jours = 2,4 mois, soit 1 512 € de dépenses.
    const { juste } = v.strategiePrix(entree)
    expect(juste.signe).toBeCloseTo(288_000)
    expect(juste.honoraires).toBeCloseTo(14_400)
    expect(juste.net).toBeCloseTo(273_600)
    expect(juste.depenses).toBeCloseTo(1_512)
    expect(juste.final).toBeCloseTo(272_088)
  })
  it('ramène le prix haut au prix du marché avant la négociation', () => {
    // 330 000 affichés, vendus sur 300 000 - 6 % = 282 000 ; net 267 900 ; 12 mois = 7 560 €.
    const { haut } = v.strategiePrix(entree)
    expect(haut.affiche).toBeCloseTo(330_000)
    expect(haut.dernierPrix).toBe(300_000)
    expect(haut.final).toBeCloseTo(260_340)
  })
  it('garde le prix haut quand il trouve preneur sans baisser', () => {
    // 330 000 - 6 % = 310 200 ; net 294 690 ; moins 7 560 €.
    const { haut } = v.strategiePrix({ ...entree, baisse: false })
    expect(haut.dernierPrix).toBe(haut.affiche)
    expect(haut.final).toBeCloseTo(287_130)
  })
  it('déroule le prix attractif', () => {
    // 285 000 sans négociation ; net 270 750 ; 1,2 mois = 756 €.
    expect(v.strategiePrix(entree).bas.final).toBeCloseTo(269_994)
  })
  it('donne trois fois le même résultat sans écart ni différence de rythme', () => {
    const r = { jours: 100, negociation: 5 }
    const s = v.strategiePrix({ ...entree, ecartHaut: 0, ecartBas: 0, haut: r, juste: r, bas: r })
    expect(s.haut).toEqual(s.juste)
    expect(s.bas).toEqual(s.juste)
  })
  it('baisse avec le délai, la négociation et les honoraires', () => {
    const final = (jours: number, negociation: number, h: number) => v.scenarioPrix(300_000, 300_000, { jours, negociation }, h, depenses).final
    expect(final(200, 5, 5)).toBeLessThan(final(100, 5, 5))
    expect(final(100, 6, 5)).toBeLessThan(final(100, 5, 5))
    expect(final(100, 5, 6)).toBeLessThan(final(100, 5, 5))
    expect(v.scenarioPrix(300_000, 300_000, { jours: 500, negociation: 0 }, 0, RIEN).final).toBe(300_000)
  })
})

const contexte: v.OffreContexte = {
  honoraires: 5, chargeAcquereur: false, dept: '69', taux: 3.9, annees: 25, assurance: 0.3,
  frais: { garantiePct: 1.3, dossier: 1_000 }, depenses,
}
const offre: v.OffreEntree = { prix: 300_000, financement: 'accord', apport: 60_000, revenus: 6_000, credits: 0, venteLiee: 'non', mois: 3 }
const juger = (o: Partial<v.OffreEntree> = {}, c: Partial<v.OffreContexte> = {}) => v.jugerOffre({ ...offre, ...o }, { ...contexte, ...c })

describe('une offre', () => {
  it('laisse au vendeur le net, moins ses dépenses jusqu’à la signature', () => {
    const r = juger()
    expect(r.net).toBe(285_000)
    expect(r.depenses).toBe(1_890)
    expect(r.reste).toBe(283_110)
  })
  it("calcule l'effort de l'acheteur comme les calculettes d'achat", () => {
    const b = budgetTotal({ prix: 300_000, honorairesPct: 5, chargeAcquereur: false, travaux: 0, apport: 60_000, garantiePct: 1.3, dossier: 1_000, dept: '69', neuf: false, primo: false, mobilier: 0 })
    const m = mensualite(b.emprunt, 3.9, 25, 0.3).total
    const r = juger({ credits: 200 })
    expect(r.emprunt).toBeCloseTo(b.emprunt)
    expect(r.effort).toBeCloseTo(((m + 200) / 6_000) * 100)
    expect(r.partApport).toBeCloseTo((60_000 / b.total) * 100)
  })
  it('tient compte des honoraires payés par l’acquéreur : même net, moins de frais de notaire', () => {
    const r = juger({}, { chargeAcquereur: true })
    expect(r.net).toBe(juger().net)
    expect(r.emprunt).toBeLessThan(juger().emprunt)
  })
  it('sans prêt, ne dépend ni des revenus ni de l’apport', () => {
    const r = juger({ financement: 'comptant', revenus: 0, apport: 0 })
    expect(r).toMatchObject({ emprunt: 0, mensualite: 0, effort: 0, partApport: 100, niveau: 2, points: 8 })
  })
  it('reste possible avec un apport qui couvre tout', () =>
    expect(juger({ apport: 900_000 })).toMatchObject({ emprunt: 0, effort: 0, niveau: 2 }))
  it.each([['comptant', 2], ['accord', 2], ['etude', 1], ['aucun', 0]] as const)('financement « %s » : niveau %s', (financement, n) =>
    expect(juger({ financement }).criteres.financement).toBe(n))
  it.each([['non', 2], ['compromis', 1], ['aVendre', 0]] as const)('vente liée « %s » : niveau %s', (venteLiee, n) =>
    expect(juger({ venteLiee }).criteres.venteLiee).toBe(n))
  it("juge l'effort de part et d'autre de 33 % et 35 %", () => {
    const { mensualite: m } = juger()
    const niveau = (effort: number) => juger({ revenus: (m / effort) * 100 }).criteres.effort
    expect([20, 32.9, 33.1, 34.9, 35.1, 80].map(niveau)).toEqual([2, 2, 1, 1, 0, 0])
    expect(juger({ revenus: 0 })).toMatchObject({ effort: null, criteres: { effort: 1 } })
  })
  it("juge l'apport : 10 % du budget, puis les frais de notaire", () => {
    const b = budgetTotal({ prix: 300_000, honorairesPct: 5, chargeAcquereur: false, travaux: 0, apport: 25_000, garantiePct: 1.3, dossier: 1_000, dept: '69', neuf: false, primo: false, mobilier: 0 })
    const niveau = (apport: number) => juger({ apport }).criteres.apport
    expect(b.notaire).toBeGreaterThan(23_000)
    expect([0, b.notaire - 1, b.notaire + 1, 31_000, 35_000].map(niveau)).toEqual([0, 0, 1, 1, 2])
  })
  it('vaut son point le plus faible', () => {
    expect(juger().niveau).toBe(2)
    expect(juger({ financement: 'etude' }).niveau).toBe(1)
    expect(juger({ financement: 'etude', venteLiee: 'aVendre' }).niveau).toBe(0)
  })
})

describe('classement des offres', () => {
  const rang = (...l: Partial<v.OffreEntree>[]) => v.classerOffres(l.map((o) => juger(o)))
  it('place la solidité avant le prix', () => {
    expect(rang({ prix: 330_000, financement: 'aucun' }, {})).toEqual([1, 0])
    expect(rang({ financement: 'aucun' }, { financement: 'etude' }, {})).toEqual([2, 1, 0])
  })
  it('départage par le nombre de points faibles, le prêt, puis le net', () => {
    expect(rang({ financement: 'aucun', venteLiee: 'aVendre' }, { financement: 'aucun' })).toEqual([1, 0])
    expect(rang({ prix: 305_000 }, { financement: 'comptant' })).toEqual([1, 0])
    expect(rang({}, { prix: 301_000 })).toEqual([1, 0])
    expect(rang({ mois: 2 }, { mois: 6 })).toEqual([0, 1])
  })
})

describe('chances nécessaires pour prendre un risque', () => {
  it('égalise le risque et la sûreté', () => {
    // 10 000 € de plus, 5 000 € perdus en cas d'échec : une chance sur trois suffit.
    expect(v.seuilReussite(290_000, 280_000, 5_000)).toBeCloseTo(100 / 3)
    for (const [a, b, c] of [[290_000, 280_000, 5_000], [281_000, 280_000, 9_000], [350_000, 280_000, 1]]) {
      const p = v.seuilReussite(a, b, c)! / 100
      expect(p * a + (1 - p) * (b - c)).toBeCloseTo(b)
    }
  })
  it('monte avec le coût de l’échec et baisse avec le gain', () => {
    expect(v.seuilReussite(290_000, 280_000, 8_000)!).toBeGreaterThan(v.seuilReussite(290_000, 280_000, 5_000)!)
    expect(v.seuilReussite(295_000, 280_000, 5_000)!).toBeLessThan(v.seuilReussite(290_000, 280_000, 5_000)!)
  })
  it('n’a pas de sens sans gain, et vaut zéro si échouer ne coûte rien', () => {
    expect(v.seuilReussite(280_000, 280_000, 5_000)).toBeNull()
    expect(v.seuilReussite(270_000, 280_000, 5_000)).toBeNull()
    expect(v.seuilReussite(290_000, 280_000, -3_000)).toBe(0)
  })
})

describe('objections', () => {
  it('trouve le prix qui efface un écart d’honoraires', () => {
    // 300 000 à 3 % : net 291 000 ; à 5 %, il faut 306 315,79 €.
    const r = v.compenserHonoraires(300_000, 5, 3)
    expect(r.net).toBe(291_000)
    expect(r.ecart).toBe(6_000)
    expect(r.prixEgal).toBeCloseTo(306_315.79)
    expect(r.hausse).toBeCloseTo(2.105, 3)
    expect(netVendeur(r.prixEgal, 5, false).net).toBeCloseTo(r.net)
  })
  it('ne demande aucune hausse à honoraires égaux, et une baisse s’ils sont plus élevés ailleurs', () => {
    expect(v.compenserHonoraires(300_000, 5, 5).hausse).toBeCloseTo(0)
    expect(v.compenserHonoraires(300_000, 5, 6).hausse).toBeLessThan(0)
  })
  it.each([1, 6, 12, 24])("annule exactement le coût de l'attente avec la hausse trouvée, sur %s mois", (mois) => {
    const r = v.hausseNecessaire(300_000, depenses, mois)
    expect(r.cout).toBeCloseTo(630 * mois)
    expect(r.hausse).toBeCloseTo((630 * mois) / 3_000)
    expect(coutAttente({ prix: 300_000, evolutionAnnuelle: r.parAn, ...depenses }, mois).total).toBeCloseTo(0)
  })
  it('ne demande aucune hausse sans dépenses', () =>
    expect(v.hausseNecessaire(300_000, RIEN, 6)).toEqual({ cout: 0, hausse: 0, parAn: 0 }))
})
