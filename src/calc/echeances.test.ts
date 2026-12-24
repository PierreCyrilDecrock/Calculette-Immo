import { describe, expect, it } from 'vitest'
import { ajouterJours, aRevoir, AUTRES_SOURCES, BAREMES, finDeVerification, finDuReleve, perimes, perimesPour } from './echeances'
import { SOURCES, type CleSource, type Source } from './sources'
import { EMOLUMENTS, HCSF, MICRO, PLUS_VALUE, LOYERS, VERIFIE_JOUR, VERIFIE_LE } from './baremes'
import { dateLongue } from '../format'

const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d })

describe('dates des barèmes', () => {
  it.each([
    ['2026-12-24', '2027-02-07'], ['2027-01-31', '2027-03-17'], ['2028-02-01', '2028-03-17'], ['2027-02-01', '2027-03-18'], ['2027-11-20', '2028-01-04'],
  ])('garde un relevé de taux 45 jours : du %s au %s', (releve, fin) => expect(finDuReleve(releve)).toBe(fin))
  it("compte les jours sans se tromper au changement d'heure", () => {
    expect(ajouterJours('2027-03-27', 2)).toBe('2027-03-29')
    expect(ajouterJours('2027-10-30', 2)).toBe('2027-11-01')
    expect(ajouterJours('2027-12-31', 1)).toBe('2028-01-01')
  })
  it('écrit la même date de vérification partout, et la garde un an', () => {
    expect(dateLongue(VERIFIE_JOUR)).toBe(VERIFIE_LE)
    expect(finDeVerification()).toBe(ajouterJours(VERIFIE_JOUR, 365))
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

describe('barèmes qui datent trop', () => {
  const ids = (releve: string, jour: string) => perimes(releve, jour).map((p) => p.id)
  it('ne signale rien tant que tout est à jour', () => expect(ids('2026-12-24', '2026-12-24')).toEqual([]))
  it('signale les taux du crédit au 45e jour, pas la veille', () => {
    expect(ids('2027-06-10', '2027-07-24')).not.toContain('taux')
    expect(ids('2027-06-10', '2027-07-25')).toContain('taux')
  })
  it('signale chaque règle le jour de son échéance, pas la veille', () => {
    for (const b of BAREMES) {
      expect(ids(b.aRevoirLe, ajouterJours(b.aRevoirLe, -1))).not.toContain(b.id)
      expect(ids(b.aRevoirLe, b.aRevoirLe)).toContain(b.id)
    }
  })
  it('signale le reste un an après la dernière vérification', () => {
    const fin = finDeVerification()
    expect(ids(fin, ajouterJours(fin, -1))).not.toContain('autres')
    expect(ids(fin, fin)).toContain('autres')
  })
  it('suit chaque source officielle une fois et une seule', () => {
    const toutes = perimes('2000-01-01', '2100-01-01').flatMap((p) => p.sources)
    expect(new Set(toutes).size).toBe(toutes.length)
    expect(new Set(toutes)).toEqual(new Set((Object.keys(SOURCES) as CleSource[]).filter((c) => (SOURCES[c] as Source).lien)))
    expect(AUTRES_SOURCES).not.toContain('assurance')
  })
  it("ne retient que ce dont le résultat dépend, et oublie le relevé quand le taux est réglé à la main", () => {
    const pour = (sources: CleSource[], regle: boolean) => perimesPour(sources, regle, '2026-12-24', '2027-02-07').map((p) => p.id)
    expect(pour(['tauxCredit', 'assurance'], false)).toEqual(['taux'])
    expect(pour(['tauxCredit', 'assurance'], true)).toEqual([])
    expect(pour(['plafondMicro'], true)).toEqual(['cotisations'])
    expect(pour(['droits', 'emoluments'], false)).toEqual([])
  })
})
