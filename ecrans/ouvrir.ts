import { expect, type Page } from '@playwright/test'

/**
 * Change d'écran et attend qu'il soit affiché. Pendant la transition, l'ancien écran reste actif :
 * sans cette attente, une saisie peut partir dans un champ du même nom, comme « Nom ».
 */
export async function ouvrir(page: Page, id: string, titre: string) {
  await page.goto(`/#${id}`)
  await expect(page).toHaveTitle(titre ? `${titre} · Calculette Immo` : 'Calculette Immo')
}
