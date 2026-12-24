import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { ouvrir } from './ouvrir'

const sansDebordement = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

async function remplir(page: Page, champs: Record<string, string>) {
  for (const [nom, valeur] of Object.entries(champs)) await page.getByRole('textbox', { name: nom, exact: true }).fill(valeur)
}

async function creerVendeurs(page: Page, nom = 'Claire et Julien Martin') {
  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('link', { name: 'Nouveau client' }).click()
  await remplir(page, {
    Nom: nom, 'Prix affiché': '320 000', Honoraires: '5', "Prix d'achat": '210 000', 'Détenu depuis': '12', 'Reste à rembourser': '120 000',
    'Taux de ce crédit': '1,8', 'Intérêts et assurance': '350', 'Charges et entretien': '180', 'Taxe foncière': '1 400',
  })
  await page.getByRole('combobox', { name: 'Département' }).selectOption({ label: '69 · Rhône et Lyon' })
  await page.getByRole('radio', { name: 'Achat', exact: true }).check()
}

test('une fiche saisie une fois remplit les calculettes et survit au rechargement', async ({ page }) => {
  await creerVendeurs(page)
  await sansDebordement(page)
  await expect(page.locator('.fiche > footer')).toContainText(/169\s656/)
  await page.getByRole('link', { name: 'Calculettes' }).click()
  await page.reload()
  const vendeurs = page.locator('#famille-vendeur .tuile')
  await expect(vendeurs.filter({ hasText: 'À compléter' })).toHaveCount(2)
  await expect(vendeurs.filter({ hasText: 'Plus-value' })).toContainText(/12\s264/)
  await sansDebordement(page)
})

test('chaque client garde ses chiffres, et on peut continuer sans client', async ({ page }) => {
  await creerVendeurs(page)
  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('link', { name: 'Nouveau client' }).click()
  await expect(page.getByRole('textbox', { name: 'Prix affiché' })).toHaveValue('')
  await remplir(page, { Nom: 'Sofia Benali' })
  await page.getByRole('radio', { name: 'Acheter' }).check()
  await remplir(page, { 'Revenus nets du foyer': '4 200', 'Crédits en cours': '250', Apport: '40 000' })
  await page.getByRole('combobox', { name: 'Département' }).selectOption('68')
  await expect(page.locator('.fiche > footer')).toContainText(/2\d\d\s\d{3}/)

  await ouvrir(page, 'clients', 'Mes clients')
  await expect(page.locator('.clients li')).toHaveCount(2)
  await page.getByRole('link', { name: /Claire et Julien/ }).click()
  await expect(page.locator('.client')).toContainText('Claire et Julien Martin')
  await ouvrir(page, 'fiche', 'Fiche client')
  await expect(page.getByRole('textbox', { name: 'Prix affiché' })).toHaveValue(/320\s000/)

  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('link', { name: 'Continuer sans client' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('chiffrer')
})

test('une fiche se supprime après confirmation', async ({ page }) => {
  await creerVendeurs(page)
  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('button', { name: /^Supprimer la fiche/ }).click()
  await page.getByRole('button', { name: 'Garder' }).click()
  await expect(page.locator('.clients li')).toHaveCount(1)
  await page.getByRole('button', { name: /^Supprimer la fiche/ }).click()
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click()
  await expect(page.locator('.clients li')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.clients li')).toHaveCount(0)
})

test('un champ impossible est signalé et ne compte pas', async ({ page }) => {
  await creerVendeurs(page)
  const taux = page.getByRole('textbox', { name: 'Honoraires', exact: true })
  await taux.fill('500')
  await expect(page.getByRole('alert')).toHaveText('Entre 0 et 20')
  await expect(page.locator('.fiche > footer')).toContainText('À compléter')
  await taux.fill('5')
  await expect(page.locator('.fiche > footer')).toContainText(/169\s656/)
})

test('la calculette prévient tant que les chiffres sont ceux de l’exemple', async ({ page }) => {
  await creerVendeurs(page)
  await ouvrir(page, 'estimation', 'Estimation au m²')
  await expect(page.locator('.exemple')).toBeVisible()
  await page.getByRole('button', { name: 'Les chiffres affichés sont les bons' }).click()
  await expect(page.locator('.exemple')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Envoyer au client' })).toBeVisible()
})

test('la présentation se parcourt et son curseur recalcule', async ({ page }) => {
  await creerVendeurs(page)
  await ouvrir(page, 'presenter', 'Présentation')
  await expect(page.locator('.montant')).toHaveText(/169\s656/)
  await expect(page.locator('.presentation')).toContainText('Estimation non contractuelle')
  await sansDebordement(page)
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Où vont vos')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.montant')).toHaveText(/5\s806/)
  await page.getByRole('slider').press('End')
  await expect(page.locator('.montant')).toHaveText(/11\s600/)
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeHidden()
  await page.getByRole('link', { name: 'Quitter la présentation' }).click()
  await expect(page.locator('.client')).toBeVisible()
})

test('un bien hérité demande les frais payés avant d’annoncer un solde', async ({ page }) => {
  await creerVendeurs(page)
  await page.getByRole('radio', { name: 'Héritage', exact: true }).check()
  await expect(page.locator('.fiche > footer')).not.toContainText(/169\s656/)
  await remplir(page, { 'Droits et frais payés': '0' })
  await sansDebordement(page)
  await ouvrir(page, 'plus-value', 'Plus-value')
  // 304 000 - 210 000 - 31 500 = 62 500 € ; à 12 ans, 58 % à 19 % et 88,45 % à 17,2 %.
  await expect(page.locator('.grand .sr')).toHaveText(/16\s396/)
  await page.locator('.pastilles').getByRole('button', { name: 'À confirmer par un notaire' }).click()
  await expect(page.locator('#a-confirmer')).toBeInViewport()
  await expect(page.locator('#a-confirmer')).toContainText('Bien hérité ou reçu en donation')
  await sansDebordement(page)
})

test('le PDF porte le nom du mandataire et se télécharge', async ({ page, isMobile }) => {
  await creerVendeurs(page)
  await ouvrir(page, 'profil', 'Mon profil')
  await remplir(page, { Nom: 'Agent Exemple' })
  await page.locator('input[type=file]').setInputFiles('public/icone-192.png')
  await expect(page.getByRole('img', { name: 'Votre logo' })).toBeVisible()
  await sansDebordement(page)
  // Sur mobile, on simule un appareil sans partage de fichier : il doit alors enregistrer.
  if (isMobile) await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  await ouvrir(page, 'pdf', 'PDF pour le client')
  await page.reload()
  const envoyer = page.locator('.envoi button')
  await expect(envoyer).toBeEnabled()
  await sansDebordement(page)
  await expect(envoyer).toHaveText('Enregistrer le PDF')
  const attente = page.waitForEvent('download')
  await envoyer.click()
  const fichier = await attente
  expect(fichier.suggestedFilename()).toBe('votre-projet-de-vente-claire-et-julien-martin.pdf')
  expect((await readFile(await fichier.path())).subarray(0, 5).toString()).toBe('%PDF-')
  for (const nom of ['Solde après vente', "Coût de l'attente"]) await page.getByRole('switch', { name: nom }).click()
  await expect(envoyer).toBeDisabled()
})

test('un taux relevé sert de départ aux calculettes et garde sa date', async ({ page }) => {
  await ouvrir(page, 'baremes', 'Taux et barèmes')
  await page.getByRole('link', { name: /Taux du crédit/ }).click()
  await page.getByRole('button', { name: 'Taux sur 25 ans : moins 0,05 %' }).click()
  await page.getByRole('link', { name: 'Enregistrer à la date du jour' }).click()
  await expect(page.locator('.vers').first()).toContainText(/3,85/)
  await ouvrir(page, 'mensualites', 'Mensualités')
  await expect(page.getByRole('textbox', { name: 'Taux du crédit' })).toHaveValue('3,85')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Taux du crédit' })).toHaveValue('3,85')
  await ouvrir(page, 'taux', 'Taux du crédit')
  await page.getByRole('button', { name: "Revenir aux taux de l'application" }).click()
  await ouvrir(page, 'mensualites', 'Mensualités')
  await expect(page.getByRole('textbox', { name: 'Taux du crédit' })).toHaveValue('3,9')
})

test('une règle officielle ouvre sa source', async ({ page }) => {
  await ouvrir(page, 'baremes', 'Taux et barèmes')
  await sansDebordement(page)
  await page.getByRole('button', { name: /Droits de mutation/ }).click()
  await expect(page.getByRole('dialog').getByRole('link')).toHaveAttribute('href', /impots\.gouv\.fr/)
})

for (const [id, titre] of [['clients', 'Mes clients'], ['fiche', 'Fiche client'], ['presenter', 'Présentation'], ['pdf', 'PDF pour le client']])
  test(`${id} : sans client, l'écran guide au lieu de rester vide`, async ({ page }) => {
    await ouvrir(page, id, titre)
    await expect(page.locator('a.bouton')).toBeVisible()
    await sansDebordement(page)
  })

test('sur un petit téléphone, aucun libellé ne passe sous son champ', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await creerVendeurs(page)
  for (const [id, titre] of [['fiche', 'Fiche client'], ['profil', 'Mon profil'], ['taux', 'Taux du crédit']]) {
    await ouvrir(page, id, titre)
    await expect(page.locator('.ligne').first()).toBeVisible()
    await sansDebordement(page)
    expect(await page.evaluate(() => [...document.querySelectorAll('.ligne')].filter((l) => {
      const texte = document.createRange()
      texte.selectNodeContents(l.firstElementChild!)
      return texte.getBoundingClientRect().right > l.lastElementChild!.getBoundingClientRect().left
    }).map((l) => l.textContent))).toEqual([])
  }
})

test('un barème qui date trop est signalé à l’accueil, dans la calculette et avant le PDF', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2030-01-15T10:00:00'))
  await ouvrir(page, '', '')
  await expect(page.locator('.perimes')).toContainText('10 barèmes datent trop')
  await sansDebordement(page)
  await page.getByRole('link', { name: 'Voir les taux et barèmes' }).click()
  await expect(page.locator('.etat')).toHaveText(/10\sbarèmes à revoir/)
  await sansDebordement(page)
  await ouvrir(page, 'frais-notaire', 'Frais de notaire')
  await expect(page.locator('.bloc .perimes')).toContainText('Droits de mutation')
  await expect(page.locator('.bloc .perimes')).not.toContainText('Taux du crédit')
  await sansDebordement(page)
  await creerVendeurs(page)
  await ouvrir(page, 'pdf', 'PDF pour le client')
  await expect(page.locator('.perimes')).toContainText('Plus-value')
  await sansDebordement(page)
})

test('relever les taux du crédit fait disparaître leur avertissement', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-07T10:00:00'))
  await ouvrir(page, 'mensualites', 'Mensualités')
  await expect(page.locator('.perimes')).toContainText('Taux du crédit')
  await ouvrir(page, 'taux', 'Taux du crédit')
  await page.getByRole('link', { name: 'Enregistrer à la date du jour' }).click()
  await ouvrir(page, 'mensualites', 'Mensualités')
  await expect(page.locator('.perimes')).toHaveCount(0)
})
