import { describe, expect, it } from 'vitest'
import { DECILES, DPE, LOYERS, PTZ, RENOVATION, SURVIE, VALEUR_VERTE, type Menage, type Zone } from './baremes'
import { fraisNotaire, mensualite } from './moteurs'
import * as p from './projets'

const ancien = { dept: '69', neuf: false, primo: false, mobilier: 0 }
const croissant = (l: number[]) => l.every((v, i) => i === 0 || v > l[i - 1])

describe('estimation au m²', () => {
  const ventes = [{ prix: 200_000, surface: 50 }, { prix: 270_000, surface: 60 }, { prix: 180_000, surface: 60 }]
  it('part de la vente médiane', () => {
    const r = p.estimation(70, ventes, [])
    expect(r.m2).toEqual([3_000, 4_000, 4_500])
    expect(r.valeur).toBe(280_000)
    expect([r.bas, r.haut]).toEqual([210_000, 315_000])
  })
  it('additionne les ajustements', () => {
    const r = p.estimation(70, ventes, [10, -15, 7])
    expect(r.valeur).toBeCloseTo(280_000 * 1.02)
    expect(r.prixM2).toBeCloseTo(4_080)
  })
  it('fait la moyenne des deux ventes centrales quand leur nombre est pair', () =>
    expect(p.estimation(10, ventes.slice(0, 2), []).median).toBe(4_250))
  it('garde une marge quand les ventes sont identiques, et une valeur positive', () => {
    const r = p.estimation(50, [ventes[0], ventes[0], ventes[0]], [])
    expect(r.bas).toBeCloseTo(194_000)
    expect(r.haut).toBeCloseTo(206_000)
    expect(p.estimation(50, ventes, [-50, -50]).valeur).toBeGreaterThan(0)
  })
})

describe('part des ménages selon le revenu', () => {
  it.each(Object.keys(DECILES) as Menage[])('retrouve les déciles publiés par l’Insee : %s', (m) => {
    expect(croissant(DECILES[m])).toBe(true)
    DECILES[m].forEach((v, i) => expect(p.partMenages(v, m)).toBeCloseTo(90 - i * 10))
  })
  it('décroît sans saut, de 100 % vers 0', () => {
    expect(p.partMenages(0, 'tous')).toBe(100)
    for (let r = 0; r < 300_000; r += 500) {
      const ecart = p.partMenages(r, 'tous') - p.partMenages(r + 500, 'tous')
      expect(ecart).toBeGreaterThan(0)
      expect(ecart).toBeLessThan(1.2)
    }
    expect(p.partMenages(1_000_000, 'tous')).toBeLessThan(1)
  })
})

describe('impact du prix affiché', () => {
  const e = { apport: 40_000, taux: 3.9, annees: 25, assurance: 0.3, notaire: ancien }
  it('donne le revenu qui correspond à 35 % d’effort', () => {
    const emprunt = 300_000 + fraisNotaire(300_000, ancien).total - 40_000
    expect(p.revenuNecessaire(300_000, e) * 0.35).toBeCloseTo(mensualite(emprunt, 3.9, 25, 0.3).total)
    expect(p.revenuNecessaire(30_000, e)).toBe(0)
  })
  it('compte plus de foyers au prix le plus bas', () => {
    const r = p.impactPrix(320_000, 300_000, 'couple', e)
    expect(r.partB).toBeGreaterThan(r.partA)
    expect(r.variation).toBeCloseTo((r.partB / r.partA - 1) * 100)
    expect(p.impactPrix(300_000, 300_000, 'couple', e).variation).toBe(0)
  })
})

describe('solde après vente', () => {
  const pv = { prixAchat: 200_000, annees: 10, cedants: 1, residencePrincipale: true, fraisAcquisition: null, travaux: null }
  const e = { prix: 300_000, honoraires: 5, chargeAcquereur: false, capitalDu: 100_000, tauxPret: 2, exonereIndemnite: false, autresFrais: 1_000, diagnostics: 0, plusValue: pv }
  it('retient la plus petite des deux limites de l’indemnité', () => {
    expect(p.indemniteAnticipee(100_000, 2)).toBeCloseTo(1_000)
    expect(p.indemniteAnticipee(100_000, 7)).toBeCloseTo(3_000)
  })
  it('suit le calcul fait à la main', () => {
    expect(p.soldeVente(e).solde).toBeCloseTo(300_000 - 15_000 - 100_000 - 1_000 - 1_000)
    expect(p.soldeVente({ ...e, exonereIndemnite: true }).indemnite).toBe(0)
    expect(p.soldeVente({ ...e, diagnostics: 400 }).solde).toBeCloseTo(p.soldeVente(e).solde - 400)
  })
  it('donne le même impôt que les honoraires soient payés par le vendeur ou par l’acquéreur', () => {
    const taxe = { ...e, plusValue: { ...pv, residencePrincipale: false } }
    // 285 000 - 200 000 - 15 000 - 30 000 = 40 000 ; abattements 30 % et 8,25 %
    expect(p.soldeVente(taxe).impot).toBeCloseTo(40_000 * 0.7 * 0.19 + 40_000 * 0.9175 * 0.172)
    expect(p.soldeVente({ ...taxe, chargeAcquereur: true }).impot).toBeCloseTo(p.soldeVente(taxe).impot)
  })
})

describe('acheter ou louer', () => {
  const e = { prix: 250_000, notaire: ancien, apport: 40_000, taux: 3.9, annees: 25, assurance: 0.3, loyer: 1_100, evolutionPrix: 1, evolutionLoyer: 1.5, placement: 2, charges: 2_000, evolutionCharges: 0, fraisRevente: 5, garantiePct: 0, dossier: 0 }
  it('part avec un retard égal aux frais d’achat et de revente', () =>
    expect(p.acheterOuLouer(e).ecarts[0]).toBeCloseTo(-fraisNotaire(250_000, ancien).total - 12_500))
  it('suit un cas simple fait à la main', () => {
    // Achat comptant, sans évolution ni rendement : chaque année fait gagner le loyer, moins les charges.
    const r = p.acheterOuLouer({ ...e, apport: 900_000, evolutionPrix: 0, evolutionLoyer: 0, placement: 0, loyer: 1_000, charges: 2_000 })
    const retard = fraisNotaire(250_000, ancien).total + 12_500
    expect(r.emprunt).toBe(0)
    expect(r.ecarts[3]).toBeCloseTo(3 * 10_000 - retard)
    expect(r.annee).toBe(Math.ceil(retard / 10_000))
  })
  it('capitalise l’épargne du locataire au rendement annuel choisi', () => {
    const r = p.acheterOuLouer({ ...e, apport: 900_000, evolutionPrix: 0, placement: 10, loyer: 0, charges: 0, fraisRevente: 0 })
    expect(r.ecarts[1]).toBeCloseTo(250_000 - (250_000 + fraisNotaire(250_000, ancien).total) * 1.1)
    expect(r.annee).toBeNull()
  })
  it('fait évoluer les charges du propriétaire', () => {
    const f = { ...e, apport: 900_000, evolutionPrix: 0, evolutionLoyer: 0, placement: 0, loyer: 1_000, charges: 2_000 }
    const fixe = p.acheterOuLouer(f).ecarts
    const indexe = p.acheterOuLouer({ ...f, evolutionCharges: 10 }).ecarts
    expect(indexe[1]).toBeCloseTo(fixe[1])
    // Trois années à 2 000, 2 200 et 2 420 € au lieu de 2 000 €.
    expect(fixe[3] - indexe[3]).toBeCloseTo(620)
  })
  it('compte la garantie et le dossier dans le prêt', () => {
    const r = p.acheterOuLouer({ ...e, garantiePct: 1.3, dossier: 1_000 })
    const sans = p.acheterOuLouer(e)
    expect(r.emprunt).toBeCloseTo((sans.emprunt + 1_000) / 0.987)
    expect(sans.ecarts[0] - r.ecarts[0]).toBeCloseTo(r.emprunt - sans.emprunt)
    expect(p.acheterOuLouer({ ...e, apport: 900_000, garantiePct: 1.3, dossier: 1_000 }).emprunt).toBe(0)
  })
  it('avance quand le loyer monte et recule quand le placement rapporte plus', () => {
    const an = (m: object) => p.acheterOuLouer({ ...e, ...m }).annee ?? 99
    expect(an({ loyer: 1_500 })).toBeLessThanOrEqual(an({}))
    expect(an({ placement: 6 })).toBeGreaterThanOrEqual(an({}))
  })
})

describe('prêt à taux zéro', () => {
  const e = { revenuFiscal: 34_000, personnes: 3, zone: 'B1' as Zone, logement: 'collectif' as p.LogementPTZ, prix: 230_000, travaux: 0, aEmprunter: 220_000 }
  it('retrouve les plafonds de ressources publiés par Service-Public', () => {
    const plafonds = (zone: Zone) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((personnes) => Math.round(p.pretTauxZero({ ...e, zone, personnes }).plafondRessources))
    expect(plafonds('A')).toEqual([49_000, 73_500, 88_200, 102_900, 117_600, 132_300, 147_000, 161_700, 161_700])
    expect(plafonds('B1')).toEqual([34_500, 51_750, 62_100, 72_450, 82_800, 93_150, 103_500, 113_850, 113_850])
    expect(plafonds('B2')).toEqual([31_500, 47_250, 56_700, 66_150, 75_600, 85_050, 94_500, 103_950, 103_950])
    expect(plafonds('C')).toEqual([28_500, 42_750, 51_300, 59_850, 68_400, 76_950, 85_500, 94_050, 94_050])
  })
  it('retrouve les plafonds de coût publiés', () => {
    const couts = (zone: Zone) => [1, 2, 3, 4, 5, 6].map((personnes) => Math.round(p.pretTauxZero({ ...e, zone, personnes }).plafondCout))
    expect(couts('A')).toEqual([150_000, 225_000, 270_000, 315_000, 360_000, 360_000])
    expect(couts('B1')).toEqual([135_000, 202_500, 243_000, 283_500, 324_000, 324_000])
    expect(couts('B2')).toEqual([110_000, 165_000, 198_000, 231_000, 264_000, 264_000])
    expect(couts('C')).toEqual([100_000, 150_000, 180_000, 210_000, 240_000, 240_000])
  })
  it('calcule un cas complet', () => {
    // 34 000 / 1,8 = 18 889 : tranche 1, 50 % de 230 000 €
    const r = p.pretTauxZero(e)
    expect(r).toMatchObject({ tranche: 1, quotite: 50, duree: 25, differe: 10, refus: null })
    expect(r.montant).toBeCloseTo(115_000)
  })
  it('change de tranche exactement au seuil', () => {
    for (const zone of Object.keys(PTZ.tranches) as Zone[])
      PTZ.tranches[zone].forEach((seuil, i) => {
        const un = { ...e, zone, personnes: 1, prix: 90_000 }
        expect(p.pretTauxZero({ ...un, revenuFiscal: seuil }).tranche).toBe(i + 1)
        if (i < 3) expect(p.pretTauxZero({ ...un, revenuFiscal: seuil + 1 }).tranche).toBe(i + 2)
        else expect(p.pretTauxZero({ ...un, revenuFiscal: seuil + 1 }).refus).toBe('revenus')
      })
  })
  it('retient au moins le neuvième du coût comme revenu', () =>
    expect(p.pretTauxZero({ ...e, revenuFiscal: 5_000, prix: 270_000 }).revenuRetenu).toBe(30_000))
  it('réserve l’ancien aux zones B2 et C, avec un quart de travaux', () => {
    const a = { ...e, logement: 'ancien' as const, prix: 90_000, personnes: 2, revenuFiscal: 25_000 }
    expect(p.pretTauxZero({ ...a, zone: 'B1', travaux: 40_000 }).refus).toBe('zone')
    expect(p.pretTauxZero({ ...a, zone: 'C', travaux: 29_999 })).toMatchObject({ refus: 'travaux', montant: 0 })
    expect(p.pretTauxZero({ ...a, zone: 'C', travaux: 30_000 })).toMatchObject({ refus: null, cout: 120_000, quotite: 40, montant: 48_000 })
  })
  it('ne dépasse jamais les autres prêts, ou 125 % pour la première tranche', () => {
    const t1 = p.pretTauxZero({ ...e, aEmprunter: 90_000 })
    expect(t1.limite).toBe(true)
    expect(t1.montant).toBeCloseTo(1.25 * (90_000 - t1.montant))
    const t2 = p.pretTauxZero({ ...e, revenuFiscal: 45_000, aEmprunter: 60_000 })
    expect(t2.montant).toBeCloseTo(30_000)
    expect(p.pretTauxZero({ ...e, aEmprunter: -5 }).montant).toBe(0)
  })
  it('finance moins une maison individuelle neuve', () =>
    expect(p.pretTauxZero({ ...e, logement: 'maison' }).montant).toBeCloseTo(69_000))
})

describe('variation de taux', () => {
  const e = { revenus: 4_200, credits: 0, apport: 40_000, taux: 3.9, annees: 25, assurance: 0.3, notaire: ancien, garantiePct: 1.3, dossier: 1_000 }
  it('fait baisser le budget quand le taux monte', () => {
    const b = [3, 3.5, 4, 4.5].map((taux) => p.budgetSelonTaux({ ...e, taux }).prix)
    expect(croissant([...b].reverse())).toBe(true)
  })
  it('emploie toute l’enveloppe', () => {
    const b = p.budgetSelonTaux(e)
    expect(b.prix + fraisNotaire(b.prix, ancien).total).toBeCloseTo(b.capital * 0.987 - 1_000 + 40_000, 0)
    expect(mensualite(b.capital, 3.9, 25, 0.3).total).toBeCloseTo(4_200 * 0.35)
  })
})

describe('prêt relais', () => {
  const e = { valeur: 300_000, honoraires: 5, capitalDu: 80_000, mensualiteActuelle: 700, quotite: 70, tauxRelais: 4.8, mois: 12, franchiseTotale: false, prixNouveau: 400_000, notaire: ancien, apport: 20_000, taux: 3.9, annees: 20, assurance: 0.36 }
  it('avance la part de la valeur, moins le crédit en cours', () => {
    const r = p.pretRelais(e)
    expect(r.relais).toBeCloseTo(130_000)
    expect(r.nouveauPret + r.relais + 20_000).toBeCloseTo(r.cout)
    expect(r.relaisMois).toBeCloseTo(130_000 * 0.048 / 12 + 39)
    expect(r.transition).toBeCloseTo(r.nouveauMois + r.relaisMois + 700)
    expect(r.resteApresVente).toBeCloseTo(285_000 - 80_000 - 130_000)
  })
  it('reporte les intérêts à la vente en franchise totale', () => {
    const r = p.pretRelais({ ...e, franchiseTotale: true })
    expect(r.relaisMois).toBeCloseTo(39)
    expect(r.interetsVente).toBeCloseTo(130_000 * (1.004 ** 12 - 1))
  })
  it('ne prête pas plus que le besoin, ni un montant négatif', () => {
    expect(p.pretRelais({ ...e, prixNouveau: 100_000 }).nouveauPret).toBe(0)
    expect(p.pretRelais({ ...e, capitalDu: 280_000 }).relais).toBe(0)
  })
  it('donne le prix de vente qui rembourse tout juste les prêts', () => {
    const { prixPlancher, relais } = p.pretRelais(e)
    expect(prixPlancher * 0.95).toBeCloseTo(80_000 + relais)
  })
})

describe('travaux et DPE', () => {
  const e = { prix: 200_000, travauxHT: 50_000, actuel: 'F' as const, vise: 'C' as const, type: 'maison' as const, revenuFiscal: 32_000, personnes: 2, idf: false }
  it('classe les foyers aux plafonds publiés par l’Anah', () => {
    expect([25_393, 25_394, 32_553, 32_554, 45_842, 45_843].map((r) => p.profilRenovation(r, 2, false))).toEqual([0, 1, 1, 2, 2, 3])
    expect(p.profilRenovation(56_580 + 7_116, 6, true)).toBe(0)
    expect(p.profilRenovation(56_580 + 7_117, 6, true)).toBe(1)
  })
  it('calcule l’aide sur le montant plafonné', () => {
    const r = p.travauxDpe(e)
    // Foyer modeste : 60 % de 40 000 € pour trois classes gagnées.
    expect(r.aide).toBe(24_000)
    expect(r.ttc).toBeCloseTo(52_750)
    expect(r.reste).toBeCloseTo(28_750)
    expect(p.travauxDpe({ ...e, vise: 'D' }).aide).toBe(18_000)
    expect(p.travauxDpe({ ...e, travauxHT: 10_000 }).aide).toBe(6_000)
  })
  it('refuse l’aide sous deux classes, ou à partir d’une classe D', () => {
    expect(p.travauxDpe({ ...e, vise: 'E' }).aide).toBe(0)
    expect(p.travauxDpe({ ...e, actuel: 'D', vise: 'B' }).eligible).toBe(false)
  })
  it('applique la valeur verte des notaires', () => {
    expect(p.travauxDpe(e).valeurApres).toBeCloseTo((200_000 * 1.07) / 0.82)
    expect(p.travauxDpe({ ...e, vise: 'F' }).plusValeur).toBeCloseTo(0)
  })
  it('garde des barèmes cohérents', () => {
    for (const t of Object.values(VALEUR_VERTE)) expect(croissant(DPE.map((c) => -t[c]))).toBe(true)
    for (const z of Object.values(RENOVATION.plafonds)) for (const l of z) expect(croissant(l.slice(0, 5))).toBe(true)
  })
})

describe('comparatif fiscal', () => {
  const e: p.FiscalEntree = {
    prix: 200_000, frais: 16_000, travaux: 0, meubles: 0, loyers: 12_000, supplementMeuble: 0, charges: 2_000, comptabilite: 0,
    emprunt: 0, taux: 0, annees: 20, assurance: 0, tmi: 30, distribuer: true,
  }
  it('suit les calculs faits à la main, sans crédit', () => {
    const r = p.comparatifFiscal(e)
    expect(r.microFoncier!.impot).toBeCloseTo(12_000 * 0.7 * 0.472)
    expect(r.reelFoncier.impot).toBeCloseTo(10_000 * 0.472)
    expect(r.microBic!.impot).toBeCloseTo(6_000 * 0.486)
    // Amortissement : (170 000 + 16 000) / 40 = 4 650 €
    expect(r.reelBic.impot).toBeCloseTo(5_350 * 0.486)
    expect(r.sci.impot).toBeCloseTo(5_350 * 0.15 + 5_350 * 0.85 * 0.314)
    expect(r.reelBic.net).toBeCloseTo(10_000 - 5_350 * 0.486)
    expect(p.comparatifFiscal({ ...e, distribuer: false }).sci.impot).toBeCloseTo(5_350 * 0.15)
  })
  it('applique le taux normal au-delà de 42 500 € de bénéfice', () => {
    const r = p.comparatifFiscal({ ...e, prix: 0, frais: 0, loyers: 102_000, distribuer: false })
    expect(r.sci.impot).toBeCloseTo(42_500 * 0.15 + 57_500 * 0.25)
  })
  it('retire les régimes simplifiés au-delà de leur plafond', () => {
    expect(p.comparatifFiscal({ ...e, loyers: 15_001 }).microFoncier).toBeNull()
    expect(p.comparatifFiscal({ ...e, loyers: 15_000 }).microFoncier).not.toBeNull()
    expect(p.comparatifFiscal({ ...e, loyers: 83_601 }).microBic).toBeNull()
  })
  it('impute 10 700 € de déficit foncier sur le revenu et reporte le reste', () => {
    // Année 1 : 12 000 - 2 000 - 40 000 = -30 000 ; 10 700 imputés, 19 300 reportés sur 10 000 € par an.
    const r = p.comparatifFiscal({ ...e, travaux: 40_000 }, 3)
    expect(r.reelFoncier.impot * 3).toBeCloseTo(-10_700 * 0.3 + 700 * 0.472)
  })
  it('n’impute jamais sur le revenu la part du déficit due aux intérêts', () => {
    // 200 000 € à 10 %, en première année : les intérêts dépassent déjà les loyers.
    const r = p.comparatifFiscal({ ...e, emprunt: 200_000, taux: 10, loyers: 6_000 }, 1)
    expect(r.reelFoncier.impot).toBeCloseTo(-2_000 * 0.3)
  })
  it('perd les déficits après dix ans', () => {
    const lourd = { ...e, travaux: 200_000 }
    const imposable = (n: number) => p.comparatifFiscal(lourd, n).reelFoncier.impot * n
    expect(imposable(11)).toBeCloseTo(-10_700 * 0.3)
    expect(imposable(12)).toBeCloseTo(-10_700 * 0.3 + 10_000 * 0.472)
  })
  it('reporte en meublé les déficits et l’amortissement non utilisés', () => {
    const r = p.comparatifFiscal({ ...e, emprunt: 200_000, taux: 8, annees: 10, loyers: 14_000, meubles: 7_000, travaux: 12_000 }, 25)
    expect(r.reelBic.impot).toBeGreaterThan(0)
    expect(r.reelBic.impot).toBeLessThan(r.reelFoncier.impot)
    expect(p.comparatifFiscal({ ...e, charges: 9_000 }).reelBic.impot).toBe(0)
  })
  it('déduit le prix des meubles de ce que laisse un meublé', () => {
    const avec = p.comparatifFiscal({ ...e, meubles: 7_000 })
    const sans = p.comparatifFiscal(e)
    expect(sans.microBic!.net - avec.microBic!.net).toBeCloseTo(700)
    expect(avec.reelBic.net).toBeCloseTo(10_000 - avec.reelBic.impot - 700)
    expect(avec.reelFoncier.net).toBeCloseTo(sans.reelFoncier.net)
  })
  it('sépare ce qui reste dans la société de ce qui arrive aux associés', () => {
    // Bénéfice de 5 350 €, IS de 15 %, puis 31,4 % sur le dividende.
    const benefice = p.comparatifFiscal(e).sci
    expect(benefice.enPoche).toBeCloseTo(5_350 * 0.85 * 0.686)
    // Charges portées à 9 000 € : 3 000 € d'argent disponible, mais une perte comptable.
    const perte = p.comparatifFiscal({ ...e, charges: 9_000 }).sci
    expect(perte.net).toBeCloseTo(3_000)
    expect(perte.enPoche).toBe(0)
    expect(p.comparatifFiscal({ ...e, distribuer: false }).sci.enPoche).toBe(0)
    expect(p.comparatifFiscal(e).reelBic.enPoche).toBe(p.comparatifFiscal(e).reelBic.net)
  })
  it('garde les taux 2026', () => expect(LOYERS).toMatchObject({ sociauxFoncier: 17.2, sociauxBic: 18.6, dividendes: 31.4 }))
})

describe('courte durée', () => {
  const e = { nuitee: 100, occupation: 50, sejour: 2, menage: 40, commission: 20, charges: 100, conciergerie: 0, residencePrincipale: false, loyer: 800, vacance: 0 }
  it('suit le calcul fait à la main', () => {
    const r = p.courteDuree(e)
    expect(r.nuits).toBe(182.5)
    expect(r.net).toBeCloseTo(182.5 * 60 - 1_200)
    expect(r.ecartMois).toBeCloseTo((r.net - 9_600) / 12)
    expect(r.recettes - r.commission - r.menage - 1_200).toBeCloseTo(r.net)
  })
  it('trouve le taux d’occupation qui égalise les deux', () => {
    const { occupationSeuil } = p.courteDuree(e)
    expect(p.courteDuree({ ...e, occupation: occupationSeuil! }).ecartMois).toBeCloseTo(0)
  })
  it('limite la résidence principale à 120 nuits', () => {
    const r = p.courteDuree({ ...e, residencePrincipale: true })
    expect(r.nuits).toBe(120)
    expect(r.occupationSeuil).toBeNull()
    expect(p.courteDuree({ ...e, menage: 500 }).occupationSeuil).toBeNull()
  })
})

describe('achat-revente', () => {
  const e: p.AchatReventeEntree = { achat: 150_000, dept: '69', marchand: true, tvaRevente: 'exoneree', travauxHT: 40_000, tvaTravaux: 10, revente: 260_000, honoraires: 5, mois: 12, apport: 0, taux: 0, chargesMois: 100 }
  it('suit le calcul fait à la main', () => {
    const r = p.achatRevente(e)
    // Émoluments sur 150 000 € : 1 595,75 € hors taxes
    expect(r.notaire).toBeCloseTo(150_000 * 0.00715 + 1_595.75 * 1.2 + 1_200 + 150)
    expect(r.marge).toBeCloseTo(260_000 - 150_000 - r.notaire - 44_000 - 13_000 - 1_200)
    expect(r.margePct).toBeCloseTo((r.marge / 260_000) * 100)
  })
  it('calcule la TVA sur la marge ou sur le prix, et la récupère sur les travaux', () => {
    const marge = p.achatRevente({ ...e, tvaRevente: 'marge' })
    expect(marge.tva).toBeCloseTo(110_000 / 6)
    expect(marge.travaux).toBe(40_000)
    expect(p.achatRevente({ ...e, tvaRevente: 'totale' }).tva).toBeCloseTo(260_000 / 6)
  })
  it('compte les droits pleins et la plus-value pour un particulier', () => {
    const r = p.achatRevente({ ...e, marchand: false, tvaRevente: 'marge' })
    expect(r.tva).toBe(0)
    expect(r.notaire).toBeCloseTo(fraisNotaire(150_000, ancien).total)
    expect(r.impot).toBeCloseTo((260_000 - 13_000 - 150_000 - r.notaire - 44_000) * 0.362)
  })
  it('compte les intérêts sur la durée du projet', () =>
    expect(p.achatRevente({ ...e, taux: 6, mois: 6, apport: 100_000 }).interets).toBeCloseTo((150_000 + p.achatRevente(e).notaire + 44_000 - 100_000) * 0.03))
  it('trouve le prix d’achat qui laisse la marge visée', () => {
    for (const m of [{}, { marchand: false }, { tvaRevente: 'marge' as const }]) {
      const achat = p.achatMaximum({ ...e, ...m }, 15)
      expect(p.achatRevente({ ...e, ...m, achat }).margePct).toBeCloseTo(15, 3)
    }
    expect(p.achatMaximum({ ...e, travauxHT: 900_000 }, 15)).toBeCloseTo(0)
    expect(p.achatRevente({ ...e, revente: 0 }).margePct).toBe(0)
  })
})

describe('viager', () => {
  // Espérances publiées par l'Insee, tables 2020-2024, ensemble de la population.
  it.each([['femme', 60, 27.44], ['femme', 70, 18.86], ['femme', 75, 14.78], ['femme', 80, 10.96], ['femme', 90, 4.84], ['homme', 60, 23.09], ['homme', 70, 15.52], ['homme', 75, 12.05], ['homme', 85, 6.02], ['homme', 90, 3.8]] as const)(
    '%s de %s ans : %s ans', (sexe, age, attendu) => expect(Math.abs(p.esperanceVie([{ sexe, age }]) - attendu)).toBeLessThan(0.1))
  it('a des tables complètes et décroissantes', () => {
    for (const s of Object.values(SURVIE)) {
      expect(s).toHaveLength(40)
      expect(croissant([...s].reverse())).toBe(true)
    }
  })
  it('dure plus longtemps sur deux têtes', () => {
    const f = { sexe: 'femme', age: 75 } as const
    const h = { sexe: 'homme', age: 78 } as const
    const deux = p.esperanceVie([f, h])
    expect(deux).toBeGreaterThan(p.esperanceVie([f]))
    expect(deux).toBeLessThan(p.esperanceVie([f]) + p.esperanceVie([h]))
  })
  const e = { valeur: 300_000, loyer: 1_000, occupe: true, bouquetPct: 30, tauxTechnique: 0, tetes: [{ sexe: 'femme' as const, age: 75 }] }
  it('suit la méthode simple quand le taux est nul', () => {
    const r = p.viager(e)
    expect(r.occupation).toBeCloseTo(12_000 * r.annees)
    expect(r.rente).toBeCloseTo((r.valeurOccupee * 0.7) / (12 * r.annees))
    expect(r.totalVerse).toBeCloseTo(r.valeurOccupee)
  })
  it('reste proche du barème Daubry à 2 % : décote de 49,3 % pour un loyer de 4 %', () => {
    const r = p.viager({ ...e, tauxTechnique: 2 })
    expect(Math.abs(r.decote - 49.3)).toBeLessThan(5)
    expect(r.capitalRente).toBeCloseTo(r.valeurOccupee * 0.7)
  })
  it('ne retire rien à un bien libre, et laisse toujours une valeur', () => {
    expect(p.viager({ ...e, occupe: false }).valeurOccupee).toBe(300_000)
    expect(p.viager({ ...e, loyer: 50_000 }).valeurOccupee).toBeCloseTo(30_000)
    expect(p.viager({ ...e, valeur: 0 }).decote).toBe(0)
  })
  it('impose 40 % de la rente avant 70 ans, puis 30 %, selon l’âge du plus âgé', () => {
    const part = (...ages: number[]) => p.viager({ ...e, tetes: ages.map((age) => ({ sexe: 'femme' as const, age })) }).imposable
    expect([part(60), part(69), part(70), part(65, 72)]).toEqual([40, 40, 30, 30])
  })
})

describe('rachat de soulte', () => {
  const e = { valeur: 300_000, capitalDu: 100_000, partSortant: 50, separation: true, apport: 0 }
  it('retrouve les émoluments publiés', () => {
    expect(p.emolumentsPartage(200_000)).toBeCloseTo(2_492.98, 1)
    expect(p.emolumentsPartage(240_000)).toBeCloseTo(2_892.18, 1)
    expect(p.emolumentsPartage(250_000)).toBeCloseTo(2_991.98, 1)
  })
  it('suit le calcul fait à la main', () => {
    const r = p.rachatSoulte(e)
    expect(r.soulte).toBe(100_000)
    expect(r.droit).toBeCloseTo(2_200)
    expect(r.notaire).toBeCloseTo(3_490.98 * 1.2, 1)
    expect(r.formalites).toBeCloseTo(1_500)
    expect(r.total).toBeCloseTo(200_000 + r.frais)
    expect(r.soulte + r.partConservee).toBe(200_000)
  })
  it('applique 2,50 % hors séparation, et rien sur un actif négatif', () => {
    expect(p.rachatSoulte({ ...e, separation: false }).droit).toBeCloseTo(5_000)
    expect(p.rachatSoulte({ ...e, capitalDu: 400_000 })).toMatchObject({ soulte: 0, droit: 0 })
    expect(p.rachatSoulte({ ...e, apport: 900_000 }).emprunt).toBe(0)
  })
})

describe('objectif annuel', () => {
  // 12 000 € TTC, 70 % : 7 000 € de commission, 5 040 € nets.
  const commission = { honorairesTTC: 12_000, partPct: 70, cotisationsPct: 25.6, frais: 0, versementLiberatoire: true, tmi: 11 }
  const e = { revenuVise: 30_000, fraisFixes: 240, mandatsVendus: 50, estimationsGagnees: 40, visitesParVente: 10, commission }
  it('remonte du revenu aux estimations', () =>
    expect(p.objectifAnnuel(e)).toMatchObject({ ventes: 6, mandats: 12, estimations: 30, visites: 60, depassePlafond: false }))
  it('atteint toujours le revenu visé, avec le moins de ventes possible', () => {
    for (const revenuVise of [1_000, 25_000, 50_400, 120_000]) {
      const r = p.objectifAnnuel({ ...e, revenuVise })!
      expect(r.netAnnuel).toBeGreaterThanOrEqual(revenuVise - 0.01)
      expect(r.netAnnuel - r.netParVente).toBeLessThan(revenuVise)
    }
  })
  it('signale une vente qui ne rapporte rien et le plafond de micro-entreprise', () => {
    expect(p.objectifAnnuel({ ...e, commission: { ...commission, frais: 9_000 } })).toBeNull()
    expect(p.objectifAnnuel({ ...e, revenuVise: 90_000 })!.depassePlafond).toBe(true)
  })
})
