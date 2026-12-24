import { expect, test, type Page } from '@playwright/test'

const OUTILS = ['net-vendeur', 'plus-value', 'cout-attente', 'capacite-emprunt', 'mensualites', 'frais-notaire', 'budget-total', 'negociation', 'rentabilite', 'commission-nette']

const resultat = (page: Page) => page.locator('.grand .sr')
const sansDebordement = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test("l'accueil mène à une calculette, et le retour ramène à l'accueil", async ({ page }) => {
  await page.goto('/')
  await sansDebordement(page)
  await page.getByRole('link', { name: /Frais de notaire/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Frais de notaire' })).toBeVisible()
  await page.getByRole('link', { name: "Retour à l'accueil" }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('chiffrer')
})

test('la recherche ignore les accents', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox').fill('mensualites')
  await expect(page.locator('.tuile')).toHaveCount(1)
})

for (const id of OUTILS)
  test(`${id} : le résultat suit le premier curseur`, async ({ page }) => {
    await page.goto(`/#${id}`)
    await sansDebordement(page)
    const avant = await resultat(page).textContent()
    await page.locator('.champs input[type=range]').first().press('End')
    await expect(resultat(page)).not.toHaveText(avant!)
    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(resultat(page)).toHaveText(avant!)
  })

test("un prix saisi au clavier suit d'une calculette à l'autre", async ({ page }) => {
  await page.goto('/#net-vendeur')
  const prix = page.getByRole('textbox', { name: 'Prix affiché' })
  await prix.fill('400 000')
  await prix.press('Enter')
  await expect(resultat(page)).toHaveText(/380\s000/)
  await page.goto('/#frais-notaire')
  await expect(page.getByRole('textbox', { name: "Prix d'achat" })).toHaveValue(/400\s000/)
  await page.reload()
  await expect(page.getByRole('textbox', { name: "Prix d'achat" })).toHaveValue(/400\s000/)
})
