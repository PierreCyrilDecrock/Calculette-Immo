import { expect, test, type Page } from '@playwright/test'
import { ouvrir } from './ouvrir'

/** Du plus petit iPhone au plus grand. */
const LARGEURS = [320, 375, 402, 440]

/** Paires de textes qui se touchent parmi les éléments donnés. */
const chevauchements = (page: Page, selecteur: string) =>
  page.locator(selecteur).evaluateAll((elements) => {
    const textes = elements.map((e) => {
      const zone = document.createRange()
      zone.selectNodeContents(e)
      return { texte: e.textContent, r: zone.getBoundingClientRect() }
    })
    return textes.flatMap((a, i) => textes.slice(i + 1)
      .filter((b) => Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0)
      .map((b) => `${a.texte} / ${b.texte}`))
  })

test.describe('petits écrans', () => {
  test.skip(({ isMobile }) => !isMobile, 'Réservé au mobile')

  for (const largeur of LARGEURS) {
    test(`${largeur} px : chaque calculette de l'accueil occupe toute la largeur`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 })
      await ouvrir(page, '', '')
      await expect(page.locator('.tuile')).toHaveCount(26)
      const etroites = await page.locator('.tuile').evaluateAll((tuiles) =>
        tuiles.filter((t) => t.clientWidth < t.parentElement!.clientWidth - 1).map((t) => t.querySelector('h3')!.textContent))
      expect(etroites).toEqual([])
      expect(await chevauchements(page, '.apercu small, .apercu b')).toEqual([])
    })

    test(`${largeur} px : les choix et les légendes des graphiques restent lisibles`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 })
      for (const [id, titre] of [['estimation', 'Estimation au m²'], ['prix-affiche', 'Impact du prix affiché'], ['pret-relais', 'Prêt relais'], ['variation-taux', 'Variation de taux']]) {
        await ouvrir(page, id, titre)
        await expect(page.locator('.visuel')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        expect(await chevauchements(page, '.choix label span'), id).toEqual([])
        expect(await chevauchements(page, '.graphe .nom'), id).toEqual([])
      }
    })
  }
})

for (const largeur of [800, 1280])
  test(`${largeur} px : les rangées de l'accueil ne laissent aucun vide`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Réservé à l'ordinateur")
    await page.setViewportSize({ width: largeur, height: 800 })
    await ouvrir(page, '', '')
    await expect(page.locator('.tuile')).toHaveCount(26)
    const vides = await page.locator('.tuiles').evaluateAll((grilles) =>
      grilles.filter((g) => Math.abs(g.lastElementChild!.getBoundingClientRect().right - g.getBoundingClientRect().right) > 1).length)
    expect(vides).toBe(0)
  })
