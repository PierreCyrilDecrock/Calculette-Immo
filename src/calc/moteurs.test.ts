import { describe, expect, it } from 'vitest'
import * as m from './moteurs'

const ancien = { dept: '69', neuf: false, primo: false, mobilier: 0 }

describe('vente', () => {
  it('passe du prix affiché au net, et inversement', () => {
    const v = m.netVendeur(300_000, 5, false)
    expect(v.net).toBe(285_000)
    expect(v.prixActe).toBe(300_000)
    expect(m.netVendeur(300_000, 5, true).prixActe).toBe(285_000)
    expect(m.prixDepuisNet(285_000, 5)).toBeCloseTo(300_000)
  })
})

describe('plus-value', () => {
  it('applique les abattements légaux', () => {
    expect(m.abattements(5)).toEqual({ impot: 0, sociaux: 0 })
    expect(m.abattements(21).impot).toBe(96)
    expect(m.abattements(21).sociaux).toBeCloseTo(26.4)
    expect(m.abattements(22)).toEqual({ impot: 100, sociaux: 28 })
    expect(m.abattements(29).sociaux).toBe(91)
    expect(m.abattements(30)).toEqual({ impot: 100, sociaux: 100 })
  })
  it('calcule une surtaxe sans saut entre les tranches', () => {
    expect(m.surtaxe(50_000)).toBe(0)
    expect(m.surtaxe(55_000)).toBeCloseTo(850)
    expect(m.surtaxe(300_000)).toBeCloseTo(18_000)
    for (const s of [60, 100, 110, 150, 160, 200, 210, 250, 260].map((k) => k * 1000))
      expect(Math.abs(m.surtaxe(s + 0.01) - m.surtaxe(s))).toBeLessThan(1)
  })
  const base = { prixVente: 300_000, fraisVente: 0, prixAchat: 200_000, annees: 10, cedants: 1, residencePrincipale: false, fraisAcquisition: null, travaux: null }
  it('calcule un cas complet', () => {
    // 300 000 - 200 000 - 15 000 - 30 000 = 55 000 ; abattements 30 % et 8,25 %
    const r = m.plusValue(base)
    expect(r.brute).toBe(55_000)
    expect(r.impot).toBeCloseTo(38_500 * 0.19)
    expect(r.sociaux).toBeCloseTo(55_000 * 0.9175 * 0.172)
    expect(r.surtaxe).toBe(0)
  })
  it('exonère la résidence principale et la détention de 30 ans', () => {
    expect(m.plusValue({ ...base, residencePrincipale: true }).total).toBe(0)
    expect(m.plusValue({ ...base, annees: 30 }).total).toBe(0)
  })
  it('apprécie la surtaxe par vendeur', () => {
    const e = { ...base, prixVente: 340_000, annees: 0, travaux: 0 }
    expect(m.plusValue(e).surtaxe).toBeGreaterThan(0)
    expect(m.plusValue({ ...e, cedants: 3 }).surtaxe).toBe(0)
  })
})

describe('attente', () => {
  it('additionne la baisse et les charges', () => {
    const c = m.coutAttente({ prix: 300_000, evolutionAnnuelle: -4, interets: 300, charges: 100, fonciere: 1200 }, 12)
    expect(c.total).toBeCloseTo(12_000 + 3_600 + 1_200 + 1_200)
  })
})

describe('crédit', () => {
  it('retrouve la mensualité de référence', () => {
    // 200 000 € à 3,8 % sur 20 ans : 1 190,98 €
    expect(m.mensualite(200_000, 3.8, 20, 0).total).toBeCloseTo(1190.98, 1)
    expect(m.mensualite(120_000, 0, 10, 0).total).toBeCloseTo(1000)
  })
  it('solde le prêt au terme et rembourse exactement le capital', () => {
    const t = m.amortissement(200_000, 3.8, 20, 0.3)
    expect(t.at(-1)!.restant).toBeCloseTo(0, 2)
    expect(t.reduce((s, l) => s + l.capital, 0)).toBeCloseTo(200_000, 2)
  })
  it("respecte 35 % d'effort, assurance comprise", () => {
    const c = m.capaciteEmprunt(4_000, 200, 3.8, 25, 0.3)
    expect(c.mensualiteMax).toBe(1_200)
    expect(m.mensualite(c.capital, 3.8, 25, 0.3).total).toBeCloseTo(1_200)
    expect(m.capaciteEmprunt(1_000, 800, 3.8, 25, 0.3).capital).toBe(0)
  })
})

describe('notaire', () => {
  it('suit le barème des émoluments', () => {
    expect(m.emoluments(250_000)).toBeCloseTo(2_394.75)
    expect(m.emoluments(6_500)).toBeCloseTo(251.55)
  })
  it('retrouve les taux globaux publiés', () => {
    expect(m.fraisNotaire(200_000, ancien).tauxTaxes).toBeCloseTo(6.3185)
    expect(m.fraisNotaire(200_000, { ...ancien, primo: true }).tauxTaxes).toBeCloseTo(5.80665)
    expect(m.fraisNotaire(200_000, { ...ancien, dept: '36' }).tauxTaxes).toBeCloseTo(5.09006)
    expect(m.fraisNotaire(200_000, { ...ancien, neuf: true }).tauxTaxes).toBe(0.715)
  })
  it("trouve le prix d'achat qui épuise l'enveloppe", () => {
    const p = m.prixMaximum(300_000, ancien)
    expect(p + m.fraisNotaire(p, ancien).total).toBeCloseTo(300_000, 0)
    expect(m.prixMaximum(0, ancien)).toBe(0)
  })
})

describe('budget', () => {
  const e = { ...ancien, prix: 300_000, honorairesPct: 5, chargeAcquereur: true, travaux: 10_000, garantiePct: 1.2, dossier: 1_000, apport: 40_000 }
  it('équilibre les dépenses et leur financement', () => {
    const b = m.budgetTotal(e)
    expect(b.bien + b.honoraires).toBe(300_000)
    expect(b.emprunt + e.apport).toBeCloseTo(b.total)
  })
  it('ne compte aucun frais de crédit pour un achat comptant', () => {
    const b = m.budgetTotal({ ...e, apport: 500_000 })
    expect(b.emprunt + b.garantie + b.dossier).toBe(0)
  })
})

describe('négociation, locatif et commission', () => {
  it("convertit un écart de prix en mensualité", () => {
    const n = m.ecartNegociation(310_000, 300_000, 40_000, 3.9, 25, 0)
    expect(n.parMois).toBeCloseTo(m.mensualite(10_000, 3.9, 25, 0).total)
  })
  it('calcule les rendements et le cash-flow', () => {
    const r = m.rentabilite({ ...ancien, prix: 100_000, travaux: 0, loyer: 500, vacance: 0, charges: 0, fonciere: 0, gestionPct: 0, apport: 200_000, taux: 4, annees: 20, assurance: 0 })
    expect(r.brute).toBe(6)
    expect(r.nette).toBeLessThan(6)
    expect(r.cashflow).toBe(500)
  })
  it('décompose les honoraires sans perte', () => {
    const c = m.commissionNette({ honorairesTTC: 12_000, partPct: 70, cotisationsPct: 25.6, frais: 0, versementLiberatoire: true, tmi: 11, ventes: 10 })
    expect(c.commission).toBeCloseTo(7_000)
    expect(c.net).toBeCloseTo(7_000 * 0.72)
    expect(c.tva + c.reseau + c.cotisations + c.formation + c.impot + c.net).toBeCloseTo(12_000)
  })
})
