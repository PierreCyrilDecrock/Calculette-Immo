/**
 * Contrôles croisés : valeurs recalculées à la main ou par une autre méthode,
 * et propriétés qui doivent rester vraies quels que soient les montants.
 */
import { describe, expect, it } from 'vitest'
import { DEPARTEMENTS, DMTO, HCSF, MICRO, TAUX_MOYENS } from './baremes'
import * as m from './moteurs'

const PRIX = [20_000, 60_000, 99_999, 150_000, 320_000, 750_000, 2_000_000]
const TAUX = [0, 0.5, 2, 3.55, 3.9, 7]
const DUREES = [5, 10, 15, 20, 25]
const ancien = { dept: '69', neuf: false, primo: false, mobilier: 0 }

describe('barèmes', () => {
  it('compte les 101 départements, sans doublon', () => {
    expect(new Set(DEPARTEMENTS.map(([n]) => n)).size).toBe(101)
    expect(DEPARTEMENTS).toHaveLength(101)
  })
  it('ne connaît que des exceptions rattachées à un vrai département', () => {
    const codes = DEPARTEMENTS.map(([n]) => n)
    for (const c of Object.keys(DMTO.exceptions)) expect(codes).toContain(c)
  })
  it('garde les valeurs publiées', () => {
    expect(HCSF).toEqual({ effortMax: 35, dureeMax: 25 })
    expect(TAUX_MOYENS).toEqual({ 15: 3.55, 20: 3.8, 25: 3.9 })
    expect(MICRO.cotisations + MICRO.formation).toBeCloseTo(25.8)
  })
  it.each([['69', 5], ['06', 4.5], ['36', 3.8], ['976', 4.5], ['75', 5]])('département %s : %s %%', (dept, taux) => {
    expect(m.tauxDepartement(dept, false)).toBe(taux)
    expect(m.tauxDepartement(dept, true)).toBe(Math.min(taux, 4.5))
  })
})

describe('première propriété', () => {
  it.each([['73', 4], ['65', 4.5], ['36', 3.8], ['69', 4.5], ['06', 4.5]])('département %s : %s %%', (dept, taux) =>
    expect(m.tauxDepartement(dept, true)).toBe(taux))
  it("n'est jamais plus chère qu'un achat ordinaire", () => {
    for (const [dept] of DEPARTEMENTS) expect(m.tauxDepartement(dept, true)).toBeLessThanOrEqual(m.tauxDepartement(dept, false))
  })
})

describe('abattements pour durée de détention, année par année', () => {
  // [années, impôt sur le revenu, prélèvements sociaux]
  it.each([
    [0, 0, 0], [5, 0, 0], [6, 6, 1.65], [7, 12, 3.3], [10, 30, 8.25], [15, 60, 16.5], [20, 90, 24.75], [21, 96, 26.4],
    [22, 100, 28], [23, 100, 37], [25, 100, 55], [28, 100, 82], [29, 100, 91], [30, 100, 100], [45, 100, 100],
  ])('%s ans : %s %% et %s %%', (annees, impot, sociaux) => {
    const a = m.abattements(annees)
    expect(a.impot).toBeCloseTo(impot)
    expect(a.sociaux).toBeCloseTo(sociaux)
  })
  it('ne compte que les années complètes', () => expect(m.abattements(9.9)).toEqual(m.abattements(9)))
})

describe('surtaxe sur les plus-values élevées', () => {
  it.each([
    [50_000, 0], [60_000, 1_200], [80_000, 1_600], [100_000, 2_000], [110_000, 3_300], [130_000, 3_900], [150_000, 4_500],
    [160_000, 6_400], [180_000, 7_200], [200_000, 8_000], [210_000, 10_500], [250_000, 12_500], [260_000, 15_600], [400_000, 24_000],
  ])('%s € de base : %s €', (base, attendu) => expect(m.surtaxe(base)).toBeCloseTo(attendu))
  it('ne diminue jamais quand la plus-value augmente', () => {
    for (let b = 0; b < 300_000; b += 500) expect(m.surtaxe(b + 500)).toBeGreaterThanOrEqual(m.surtaxe(b))
  })
})

describe('plus-value : règles de composition', () => {
  const base = { prixVente: 400_000, fraisVente: 0, prixAchat: 200_000, annees: 8, cedants: 1, residencePrincipale: false, fraisAcquisition: null, travaux: null }
  it("n'ouvre le forfait travaux qu'à partir de 5 ans", () => {
    expect(m.plusValue({ ...base, annees: 4 }).travaux).toBe(0)
    expect(m.plusValue({ ...base, annees: 5 }).travaux).toBe(30_000)
  })
  it('retient les montants réels quand ils sont fournis', () => {
    const r = m.plusValue({ ...base, fraisAcquisition: 18_000, travaux: 42_000, fraisVente: 10_000 })
    expect(r.brute).toBe(400_000 - 10_000 - 200_000 - 18_000 - 42_000)
  })
  it("ne taxe ni une perte, ni une vente jusqu'à 15 000 €", () => {
    expect(m.plusValue({ ...base, prixVente: 150_000 }).total).toBe(0)
    expect(m.plusValue({ ...base, prixVente: 15_000, prixAchat: 1_000 }).total).toBe(0)
  })
  it("fait baisser l'impôt, ou le laisse stable, chaque année", () => {
    for (let a = 0; a < 35; a++)
      expect(m.plusValue({ ...base, annees: a + 1 }).total).toBeLessThanOrEqual(m.plusValue({ ...base, annees: a }).total)
  })
})

describe('vente et honoraires', () => {
  it.each(PRIX)('aller et retour exact à %s €', (prix) => {
    for (const h of [0, 3, 5.5, 12]) expect(m.prixDepuisNet(m.netVendeur(prix, h, false).net, h)).toBeCloseTo(prix, 4)
  })
  it('donne le pourcentage légal, calculé sur le prix hors honoraires', () =>
    expect(m.netVendeur(210_000, (10_000 / 210_000) * 100, true).pctDuNet).toBeCloseTo(5))
})

describe("coût de l'attente", () => {
  const e = { prix: 300_000, evolutionAnnuelle: -5, interets: 400, charges: 150, fonciere: 1_800 }
  it('ne coûte rien à zéro mois', () => expect(m.coutAttente(e, 0).total).toBe(0))
  it('compose la baisse sur deux ans', () => expect(m.coutAttente(e, 24).valeur).toBeCloseTo(300_000 * (1 - 0.95 * 0.95)))
  it('devient un gain quand le marché monte assez', () =>
    expect(m.coutAttente({ ...e, evolutionAnnuelle: 5, interets: 0 }, 12).total).toBeLessThan(0))
})

describe('crédit : contrôle par simulation mois par mois', () => {
  for (const taux of TAUX)
    for (const duree of DUREES)
      it(`${taux} % sur ${duree} ans`, () => {
        const c = m.mensualite(180_000, taux, duree, 0.34)
        let reste = 180_000
        let interets = 0
        for (let k = 0; k < duree * 12; k++) {
          const i = (reste * taux) / 1200
          interets += i
          reste -= c.horsAssurance - i
        }
        expect(reste).toBeCloseTo(0, 3)
        expect(c.interets).toBeCloseTo(interets, 3)
        expect(c.total).toBeCloseTo(c.horsAssurance + 51, 6)
        const tableau = m.amortissement(180_000, taux, duree, 0.34)
        expect(tableau).toHaveLength(duree)
        expect(tableau.reduce((s, l) => s + l.interets, 0)).toBeCloseTo(interets, 3)
      })
  it('augmente la capacité avec la durée et la réduit avec le taux', () => {
    const cap = (t: number, a: number) => m.capaciteEmprunt(4_000, 0, t, a, 0.3).capital
    for (let i = 1; i < DUREES.length; i++) expect(cap(3.9, DUREES[i])).toBeGreaterThan(cap(3.9, DUREES[i - 1]))
    for (let i = 1; i < TAUX.length; i++) expect(cap(TAUX[i], 20)).toBeLessThan(cap(TAUX[i - 1], 20))
  })
})

describe('frais de notaire', () => {
  it('décompose un achat de 250 000 € dans le Rhône', () => {
    const f = m.fraisNotaire(250_000, ancien)
    expect(f.taxes).toBeCloseTo(250_000 * 0.063185)
    expect(f.notaire).toBeCloseTo((2_394.75 + 339.58) * 1.2)
    // 1 200 € de formalités et débours, dont 407,50 € reviennent au notaire.
    expect(f.notaire - 2_394.75 * 1.2 + f.debours).toBeCloseTo(1_200 + 250)
    expect(f.total).toBeCloseTo(f.taxes + f.notaire + f.debours)
  })
  it('calcule le neuf sur le prix hors taxes', () =>
    expect(m.fraisNotaire(240_000, { ...ancien, neuf: true }).taxes).toBeCloseTo(200_000 * 0.00715))
  it('déduit le mobilier de la base', () =>
    expect(m.fraisNotaire(250_000, { ...ancien, mobilier: 10_000 }).total).toBeCloseTo(m.fraisNotaire(240_000, ancien).total))
  it.each(PRIX)("retrouve le prix de %s € à partir de l'enveloppe", (prix) => {
    for (const o of [ancien, { ...ancien, neuf: true }, { ...ancien, dept: '36', primo: true }])
      expect(m.prixMaximum(prix + m.fraisNotaire(prix, o).total, o)).toBeCloseTo(prix, 1)
  })
})

describe('budget total', () => {
  it.each(PRIX)('finance exactement la dépense à %s €', (prix) => {
    for (const apport of [0, 10_000, 50_000])
      for (const chargeAcquereur of [true, false]) {
        const b = m.budgetTotal({ ...ancien, prix, honorairesPct: 6, chargeAcquereur, travaux: 8_000, garantiePct: 1.2, dossier: 900, apport })
        if (b.emprunt > 0) expect(b.emprunt + apport).toBeCloseTo(b.total, 4)
        expect(b.garantie).toBeCloseTo(b.emprunt * 0.012, 6)
        expect(b.bien + b.honoraires + b.notaire + b.travaux + b.garantie + b.dossier).toBeCloseTo(b.total, 4)
      }
  })
  it("coûte moins cher quand l'acquéreur paie les honoraires, à prix affiché égal", () => {
    const e = { ...ancien, prix: 300_000, honorairesPct: 5, travaux: 0, garantiePct: 1, dossier: 0, apport: 0 }
    expect(m.budgetTotal({ ...e, chargeAcquereur: true }).total).toBeLessThan(m.budgetTotal({ ...e, chargeAcquereur: false }).total)
  })
})

describe('négociation', () => {
  it("donne le même écart dans les deux sens", () => {
    const x = m.ecartNegociation(300_000, 280_000, 30_000, 3.9, 25, 0.3)
    const y = m.ecartNegociation(280_000, 300_000, 30_000, 3.9, 25, 0.3)
    expect(x.parMois).toBeCloseTo(y.parMois)
    expect(x.parJour * 365).toBeCloseTo(x.parMois * 12)
  })
})

describe('rentabilité locative', () => {
  const e = { ...ancien, prix: 150_000, travaux: 10_000, loyer: 800, vacance: 1, charges: 1_200, fonciere: 900, gestionPct: 7, apport: 30_000, taux: 3.9, annees: 20, assurance: 0.3 }
  it('suit le calcul fait à la main', () => {
    const r = m.rentabilite(e)
    const net = 800 * 11 * 0.93 - 1_200 - 900
    expect(r.brute).toBeCloseTo(6.4)
    expect(r.nette).toBeCloseTo((net / r.investi) * 100)
    expect(r.cashflow).toBeCloseTo(net / 12 - r.mois.credit)
  })
  it('retombe sur le cash-flow en additionnant la cascade', () => {
    const { mois, cashflow } = m.rentabilite(e)
    expect(mois.loyer - mois.vacance - mois.gestion - mois.charges - mois.fonciere - mois.credit).toBeCloseTo(cashflow)
  })
})

describe('commission nette', () => {
  it('retrouve les 27,8 % publiés par Service-Public avec le versement libératoire, plus 0,2 % de formation', () => {
    const c = m.commissionNette({ honorairesTTC: 12_000, partPct: 100, cotisationsPct: MICRO.cotisations, frais: 0, versementLiberatoire: true, tmi: 0, ventes: 1 })
    expect(c.cotisations + c.impot).toBeCloseTo(10_000 * 0.278)
    expect(c.net).toBeCloseTo(10_000 * (1 - 0.278 - 0.002))
  })
  const e = { honorairesTTC: 18_000, partPct: 80, cotisationsPct: 25.6, frais: 200, versementLiberatoire: false, tmi: 30, ventes: 6 }
  it("applique l'abattement de 34 % au barème", () => {
    const c = m.commissionNette(e)
    expect(c.commission).toBeCloseTo(12_000)
    expect(c.impot).toBeCloseTo(12_000 * 0.66 * 0.3)
    expect(c.cotisations).toBeCloseTo(12_000 * 0.256)
    expect(c.formation).toBeCloseTo(24)
    expect(c.netAnnuel).toBeCloseTo(c.net * 6)
  })
  it('répartit chaque euro des honoraires', () => {
    for (const versementLiberatoire of [true, false]) {
      const c = m.commissionNette({ ...e, versementLiberatoire })
      expect(c.tva + c.reseau + c.cotisations + c.formation + c.impot + c.frais + c.net).toBeCloseTo(18_000)
    }
  })
})

describe('plus-value : origine du bien, amortissements et exonérations', () => {
  const base = { prixVente: 300_000, fraisVente: 0, prixAchat: 200_000, annees: 10, cedants: 1, residencePrincipale: false, fraisAcquisition: null, travaux: null }
  it.each(['heritage', 'donation'] as const)('n’accorde pas le forfait de frais d’achat à un bien reçu : %s', (origine) => {
    const r = m.plusValue({ ...base, origine })
    expect(r.acquisition).toBe(0)
    // 300 000 - 200 000 - 30 000 = 70 000 ; abattements de 30 % et 8,25 %
    expect(r.brute).toBe(70_000)
    expect(r.total).toBeCloseTo(49_000 * 0.19 + 70_000 * 0.9175 * 0.172)
  })
  it('retient les frais réellement payés pour un bien reçu, et garde le forfait pour un achat', () => {
    expect(m.plusValue({ ...base, origine: 'heritage', fraisAcquisition: 9_000 }).brute).toBe(61_000)
    expect(m.plusValue({ ...base, origine: 'achat' }).acquisition).toBe(15_000)
  })
  it('ajoute les amortissements du meublé à la plus-value, sans changer les forfaits', () => {
    const e = { ...base, annees: 12 }
    const avant = m.plusValue(e)
    const apres = m.plusValue({ ...e, amortissements: 40_000 })
    expect(apres.brute - avant.brute).toBe(40_000)
    expect(apres.acquisition).toBe(avant.acquisition)
    // 12 ans : abattements de 42 % et 11,55 %
    expect(apres.impot + apres.sociaux - avant.impot - avant.sociaux).toBeCloseTo(40_000 * 0.58 * 0.19 + 40_000 * 0.8845 * 0.172)
  })
  it('peut faire naître une plus-value sur une vente à perte', () => {
    const e = { ...base, prixVente: 200_000, annees: 3 }
    expect(m.plusValue(e).brute).toBe(0)
    expect(m.plusValue({ ...e, amortissements: 20_000 }).brute).toBe(5_000)
  })
  it('n’a plus rien à payer quand une autre exonération s’applique', () =>
    expect(m.plusValue({ ...base, exoneration: true }).total).toBe(0))
  it('apprécie le seuil de 15 000 € sur la part de chaque vendeur', () => {
    const e = { ...base, prixVente: 60_000, prixAchat: 20_000, annees: 8 }
    expect(m.plusValue({ ...e, cedants: 4 }).total).toBe(0)
    expect(m.plusValue({ ...e, cedants: 3 }).total).toBeGreaterThan(0)
    expect(m.plusValue({ ...e, prixVente: 60_004, cedants: 4 }).total).toBeGreaterThan(0)
  })
})

describe('frais bancaires dans la capacité d’achat', () => {
  const banque = { garantiePct: 1.3, dossier: 1_000 }
  it('retire du prêt la garantie et le dossier', () => {
    expect(m.enveloppeAchat(200_000, 40_000, banque)).toBeCloseTo(200_000 * 0.987 - 1_000 + 40_000)
    expect(m.enveloppeAchat(200_000, 0, { garantiePct: 0, dossier: 0 })).toBe(200_000)
  })
  it('garde tout l’apport quand le prêt ne couvre pas ses propres frais', () => {
    expect(m.enveloppeAchat(0, 40_000, banque)).toBe(40_000)
    expect(m.enveloppeAchat(500, 40_000, banque)).toBe(40_000)
  })
  it.each([100_000, 220_000, 450_000])('retombe sur le même emprunt que le budget total, pour %s € empruntés', (capital) => {
    const prix = m.prixMaximum(m.enveloppeAchat(capital, 40_000, banque), ancien)
    const b = m.budgetTotal({ ...ancien, ...banque, prix, honorairesPct: 0, chargeAcquereur: false, travaux: 0, apport: 40_000 })
    expect(b.emprunt).toBeCloseTo(capital, 0)
  })
  it('ne compte aucun frais sans besoin d’emprunt', () => {
    expect(m.empruntPour(0, banque)).toBe(0)
    expect(m.empruntPour(98_700 - 1_000, banque)).toBeCloseTo(100_000)
  })
})

describe('taux d’effort', () => {
  it('compte les autres crédits du foyer', () => {
    expect(m.tauxEffort(1_000, 250, 5_000)).toBeCloseTo(25)
    expect(m.tauxEffort(1_000, 0, 5_000)).toBeCloseTo(20)
  })
})

describe('rémunération du notaire', () => {
  it('sépare les émoluments, les formalités et les débours sans changer le total', () => {
    const f = m.fraisNotaire(320_000, ancien)
    // 2 394,75 € pour 250 000 €, puis 0,799 % ; 339,58 € de formalités, hors taxes.
    expect(f.notaireHT).toBeCloseTo(2_394.75 + 559.3 + 339.58)
    expect(f.notaire).toBeCloseTo(f.notaireHT * 1.2)
    expect(f.debours).toBeCloseTo(1_200 - 407.496 + 320)
    expect(f.taxes + f.notaire + f.debours).toBeCloseTo(f.total)
  })
})
