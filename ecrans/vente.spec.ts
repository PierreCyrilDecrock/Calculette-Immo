import { expect, test, type Page } from '@playwright/test'
import { ouvrir } from './ouvrir'

const sansDebordement = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
const resultat = (page: Page) => page.locator('.grand .sr')

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test('une objection ouvre une réponse chiffrée, réglable, et mène à sa calculette', async ({ page }) => {
  await ouvrir(page, '', '')
  await page.getByRole('link', { name: /Répondre à une objection/ }).click()
  await expect(page).toHaveTitle('Objections · Calculette Immo')
  await page.getByText("« L'agence d'à côté").click()
  const bloc = page.locator('.objection[open]')
  await expect(bloc).toHaveCount(1)
  await expect(bloc.locator('.grand')).toHaveText(/7\s698/)
  await bloc.getByRole('slider').press('End')
  await expect(bloc.locator('summary')).toContainText(/100\s000/)
  await expect(bloc.locator('.grand')).toHaveText(/7\s698/)
  await expect(bloc.locator('.phrase')).toContainText(/95\s000/)
  await sansDebordement(page)
  await page.getByText('« Vos honoraires sont trop chers. »').click()
  await expect(page.locator('.objection[open] .grand')).toHaveText(/2,11/)
  await sansDebordement(page)
  await page.locator('.objection[open]').getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Net vendeur' })).toBeVisible()
})

test("la stratégie de prix suit l'hypothèse de baisse", async ({ page }) => {
  await ouvrir(page, 'strategie-prix', 'Stratégie de prix')
  const haut = page.locator('.scenarios .final td').first()
  await expect(haut).toHaveText(/279\s563/)
  await page.getByRole('switch', { name: 'Le prix haut doit baisser' }).click()
  await expect(haut).toHaveText(/302\s302/)
  await expect(resultat(page)).toHaveText(/287\s261/)
})

test('une troisième offre repart de l’exemple et peut devenir la plus sûre', async ({ page }) => {
  await ouvrir(page, 'comparer-offres', "Comparateur d'offres")
  await expect(page.locator('.offres li')).toHaveCount(2)
  await page.getByRole('radio', { name: 'Trois' }).check()
  await expect(page.locator('.offres li')).toHaveCount(3)
  await page.getByRole('textbox', { name: 'Offre 3, prix' }).fill('310 000')
  await expect(page.locator('.offres .sure')).toContainText('Offre 3')
  await page.getByRole('combobox', { name: 'Offre 3, financement' }).selectOption('aucun')
  await expect(page.locator('.offres .sure')).toContainText('Offre 1')
  await sansDebordement(page)
  await page.getByRole('radio', { name: 'Deux' }).check()
  await page.getByRole('radio', { name: 'Trois' }).check()
  await expect(page.getByRole('textbox', { name: 'Offre 3, prix' })).toHaveValue(/290\s000/)
})

test('sur un petit téléphone, les trois écrans tiennent dans la largeur', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  for (const [id, titre] of [['strategie-prix', 'Stratégie de prix'], ['comparer-offres', "Comparateur d'offres"], ['objections', 'Objections']]) {
    await ouvrir(page, id, titre)
    if (id === 'objections') await page.locator('.objection summary').nth(1).click()
    await sansDebordement(page)
    expect(await page.evaluate(() => [...document.querySelectorAll('.scenarios td, .offres dd, .reponse dd')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([])
  }
})

test('le niveau de chaque offre se lit en couleur, en clair comme en sombre', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await ouvrir(page, 'comparer-offres', "Comparateur d'offres")
    await expect(page.locator('.offres h3 .repere').first()).toHaveCSS('background-color', 'rgb(143, 227, 203)')
    await expect(page.locator('.offres h3 .repere').last()).toHaveCSS('background-color', 'rgb(255, 179, 161)')
  }
})
