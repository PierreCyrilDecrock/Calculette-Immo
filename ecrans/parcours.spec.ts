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

test('les boutons plus et moins avancent de 1 000 € exactement', async ({ page }) => {
  await page.goto('/#net-vendeur')
  const prix = page.getByRole('textbox', { name: 'Prix affiché' })
  const plus = page.getByRole('button', { name: /^Prix affiché : plus/ })
  await plus.click()
  await expect(prix).toHaveValue(/^321\s000$/)
  await page.getByRole('button', { name: /^Prix affiché : moins/ }).click({ clickCount: 2 })
  await expect(prix).toHaveValue(/^319\s000$/)
  await prix.fill('318 500')
  await prix.press('Enter')
  await plus.click()
  await expect(prix).toHaveValue(/^319\s500$/)
})

test("un appui prolongé fait défiler, puis s'arrête", async ({ page }) => {
  // Des polices lentes décalent la page pendant l'appui : il doit continuer malgré tout.
  await page.route(/\.woff2/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 300))
    await r.continue()
  })
  await page.goto('/#net-vendeur')
  const prix = page.getByRole('textbox', { name: 'Prix affiché' })
  const montant = async () => Number((await prix.inputValue()).replace(/\s/g, ''))
  await page.getByRole('button', { name: /^Prix affiché : plus/ }).hover()
  await page.mouse.down()
  await expect.poll(montant).toBeGreaterThan(323_000)
  await page.mouse.up()
  // Laisse s'afficher le dernier pas déjà lancé, puis vérifie que plus rien ne bouge.
  await page.waitForTimeout(150)
  const arret = await montant()
  await page.waitForTimeout(400)
  expect(await montant()).toBe(arret)
})

test('une infobulle montre la règle et le lien vers sa source', async ({ page }) => {
  await page.goto('/#commission-nette')
  await page.locator('.champs').getByRole('button', { name: 'Source : Cotisations sociales en BNC' }).click()
  const fenetre = page.getByRole('dialog')
  await expect(fenetre).toContainText('25,6 %')
  await expect(fenetre.getByRole('link')).toHaveAttribute('href', /service-public\.gouv\.fr/)
  await fenetre.getByRole('button', { name: 'Fermer' }).click()
  await expect(fenetre).toBeHidden()
})

test("chaque infobulle visible s'ouvre dans une fenêtre bien mise en page", async ({ page }) => {
  for (const id of ['plus-value', 'capacite-emprunt', 'frais-notaire', 'commission-nette']) {
    await page.goto(`/#${id}`)
    const boutons = page.locator('.info:visible')
    for (let i = 0; i < (await boutons.count()); i++) {
      await boutons.nth(i).click()
      const fermer = page.getByRole('dialog').getByRole('button', { name: 'Fermer' })
      expect((await fermer.boundingBox())!.width).toBeGreaterThan(280)
      await fermer.click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  }
})
