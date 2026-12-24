import { describe, expect, it } from 'vitest'
import { aRevoir, BAREMES, finDuReleve } from './echeances'
import { SOURCES } from './sources'
import { EMOLUMENTS, HCSF, MICRO, PLUS_VALUE, LOYERS } from './baremes'

const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d })

describe('dates des barèmes', () => {
  it("garde un relevé de taux jusqu'à la fin de son mois", () => {
    expect(finDuReleve('2026-12-24')).toBe('2027-01-01')
    expect(finDuReleve('2027-01-31')).toBe('2027-02-01')
    expect(finDuReleve('2027-09-01')).toBe('2027-10-01')
    expect(finDuReleve('2027-10-01')).toBe('2027-11-01')
  })
  it("change d'état le jour de l'échéance, pas la veille", () => {
    expect(aRevoir('2027-01-01', '2026-12-31')).toBe(false)
    expect(aRevoir('2027-01-01', '2027-01-01')).toBe(true)
    expect(aRevoir('2027-01-01', '2028-06-15')).toBe(true)
  })
  it('décrit chaque barème une seule fois, avec une vraie date et une source', () => {
    expect(new Set(BAREMES.map((b) => b.id)).size).toBe(BAREMES.length)
    for (const b of BAREMES) {
      expect(new Date(b.aRevoirLe).toISOString().slice(0, 10)).toBe(b.aRevoirLe)
      expect(SOURCES[b.source]).toBeDefined()
    }
  })
  it('affiche les mêmes valeurs que celles des calculs', () => {
    const v = Object.fromEntries(BAREMES.map((b) => [b.id, b.valeur]))
    expect(v.cotisations).toBe(`${fr(MICRO.cotisations)} % et ${fr(MICRO.formation)} % de formation`)
    expect(v.effort).toBe(`${HCSF.effortMax} % des revenus, sur ${HCSF.dureeMax} ans`)
    expect(v['plus-value']).toBe(`${PLUS_VALUE.impot} % et ${fr(PLUS_VALUE.prelevementsSociaux)} %`)
    expect(v.loyers).toContain(`${fr(LOYERS.sociauxFoncier)} % et ${fr(LOYERS.sociauxBic)} %`)
    expect(v.notaire).toBe(`Quatre tranches, de ${fr(EMOLUMENTS[0].taux, 3)} % à ${fr(EMOLUMENTS.at(-1)!.taux, 3)} %`)
    expect(EMOLUMENTS).toHaveLength(4)
  })
})
