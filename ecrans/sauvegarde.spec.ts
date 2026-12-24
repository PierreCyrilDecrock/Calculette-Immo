import { readFile } from 'node:fs/promises'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { ouvrir } from './ouvrir'

const MDP = 'quatre mots sans lien'
const sansDebordement = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

async function creerFiche(page: Page, nom: string, prix: string) {
  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('link', { name: 'Nouveau client' }).click()
  await expect(page).toHaveTitle('Fiche client · Calculette Immo')
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(nom)
  await page.getByRole('textbox', { name: 'Prix affiché', exact: true }).fill(prix)
}

/** Crée le fichier et rend son contenu. */
async function sauvegarder(page: Page) {
  await ouvrir(page, 'sauvegarde', 'Sauvegarde')
  await page.getByLabel('Mot de passe du fichier', { exact: true }).fill(MDP)
  const attente = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Créer le fichier' }).click()
  const fichier = await attente
  expect(fichier.suggestedFilename()).toMatch(/^calculette-immo-\d{4}-\d\d-\d\d\.txt$/)
  return readFile(await fichier.path())
}

async function choisirFichier(page: Page, buffer: Buffer) {
  await ouvrir(page, 'sauvegarde', 'Sauvegarde')
  await page.locator('input[type=file]').setInputFiles({ name: 'calculette-immo.txt', mimeType: 'text/plain', buffer })
}
async function dechiffrer(page: Page, motDePasse = MDP) {
  await page.getByLabel('Mot de passe choisi à la création', { exact: true }).fill(motDePasse)
  await page.getByRole('button', { name: 'Ouvrir' }).click()
}

/** Un second appareil : même application, mémoire vide. */
async function autreAppareil(browser: Browser) {
  const contexte = await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 800 } })
  const page = await contexte.newPage()
  page.on('pageerror', (e) => { throw e })
  return page
}

test('les fiches passent d’un appareil à l’autre, puis reviennent à jour', async ({ page, browser }) => {
  await creerFiche(page, 'Claire Exemple', '320 000')
  await creerFiche(page, 'Karim Exemple', '250 000')
  await ouvrir(page, 'profil', 'Mon profil')
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Agent Exemple')
  await ouvrir(page, 'reglages', 'Réglages')
  await page.getByRole('switch', { name: 'Viager' }).click()
  await ouvrir(page, 'clients', 'Mes clients')
  await expect(page.locator('.carte.vers')).toContainText('Aucune sauvegarde pour le moment')
  const fichier = await sauvegarder(page)
  expect(fichier.toString()).not.toMatch(/Claire|Karim|Agent/)
  await sansDebordement(page)
  await ouvrir(page, 'clients', 'Mes clients')
  await expect(page.locator('.carte.vers')).toContainText("Dernière sauvegarde aujourd'hui")
  await expect(page.locator('.carte.vers')).not.toContainText('depuis')

  const ordi = await autreAppareil(browser)
  await ouvrir(ordi, 'clients', 'Mes clients')
  await ordi.getByRole('link', { name: /Reprendre les fiches/ }).click()
  await choisirFichier(ordi, fichier)
  await dechiffrer(ordi, 'un autre mot de passe')
  await expect(ordi.getByRole('status')).toContainText("n'ouvre pas le fichier")
  await dechiffrer(ordi)
  await expect(ordi.locator('.groupe-fiches')).toContainText('Claire Exemple')
  await expect(ordi.getByRole('switch', { name: 'Reprendre aussi mon profil' })).toBeChecked()
  await ordi.getByRole('button', { name: 'Reprendre sur cet appareil' }).click()
  await expect(ordi.getByText(/2\sfiches ajoutées\. Profil et réglages repris\./)).toBeVisible()
  await ordi.reload()
  await ouvrir(ordi, 'clients', 'Mes clients')
  await expect(ordi.locator('.clients li')).toHaveCount(2)
  await ouvrir(ordi, 'reglages', 'Réglages')
  await expect(ordi.getByRole('switch', { name: 'Viager' })).not.toBeChecked()

  // Le prix change sur l'ordinateur : le fichier du retour met à jour cette seule fiche.
  await ouvrir(ordi, 'clients', 'Mes clients')
  await ordi.getByRole('link', { name: /Claire Exemple/ }).click()
  await ouvrir(ordi, 'fiche', 'Fiche client')
  await ordi.getByRole('textbox', { name: 'Prix affiché', exact: true }).fill('299 000')
  const retour = await sauvegarder(ordi)
  await choisirFichier(page, retour)
  await dechiffrer(page)
  await expect(page.locator('.groupe-fiches')).toHaveCount(1)
  await expect(page.locator('.groupe-fiches')).toContainText('À mettre à jour')
  await expect(page.locator('.groupe-fiches li')).toHaveText(['Claire Exemple'])
  await sansDebordement(page)
  await page.getByRole('button', { name: 'Reprendre sur cet appareil' }).click()
  await ouvrir(page, 'clients', 'Mes clients')
  await expect(page.locator('.clients li')).toHaveCount(2)
  await page.getByRole('link', { name: /Claire Exemple/ }).click()
  await ouvrir(page, 'fiche', 'Fiche client')
  await expect(page.getByRole('textbox', { name: 'Prix affiché', exact: true })).toHaveValue(/299\s000/)

  // Rouvrir l'ancien fichier ne fait pas revenir l'ancien prix.
  await choisirFichier(page, fichier)
  await dechiffrer(page)
  await expect(page.locator('.groupe-fiches')).toContainText('Conservées')
  await expect(page.getByText('Rien à reprendre')).toBeVisible()
  await ordi.context().close()
})

test('un profil déjà rempli n’est remplacé que sur demande', async ({ page, browser }) => {
  await creerFiche(page, 'Claire Exemple', '320 000')
  await ouvrir(page, 'profil', 'Mon profil')
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Agent Un')
  const fichier = await sauvegarder(page)
  const ordi = await autreAppareil(browser)
  await ouvrir(ordi, 'profil', 'Mon profil')
  await ordi.getByRole('textbox', { name: 'Nom', exact: true }).fill('Agent Deux')
  for (const [reprendre, nom] of [[false, 'Agent Deux'], [true, 'Agent Un']] as const) {
    await choisirFichier(ordi, fichier)
    await dechiffrer(ordi)
    const choix = ordi.getByRole('switch', { name: 'Reprendre aussi mon profil' })
    await expect(choix).not.toBeChecked()
    if (reprendre) await choix.click()
    await ordi.getByRole('button', { name: 'Reprendre sur cet appareil' }).click()
    await ouvrir(ordi, 'profil', 'Mon profil')
    await expect(ordi.getByRole('textbox', { name: 'Nom', exact: true })).toHaveValue(nom)
  }
  await ordi.context().close()
})

test('une fiche modifiée après la sauvegarde est signalée', async ({ page }) => {
  await creerFiche(page, 'Claire Exemple', '320 000')
  await sauvegarder(page)
  await ouvrir(page, 'fiche', 'Fiche client')
  await page.getByRole('textbox', { name: 'Prix affiché', exact: true }).fill('310 000')
  await ouvrir(page, 'clients', 'Mes clients')
  await expect(page.locator('.carte.vers')).toContainText('1 fiche modifiée depuis')
})

test('un fichier étranger et un mot de passe trop court sont refusés avec une explication', async ({ page }) => {
  await creerFiche(page, 'Claire Exemple', '320 000')
  await choisirFichier(page, Buffer.from('liste de courses'))
  await expect(page.getByText("n'est pas une sauvegarde de Calculette Immo")).toBeVisible()
  await page.getByLabel('Mot de passe du fichier', { exact: true }).fill('court')
  await page.getByRole('button', { name: 'Créer le fichier' }).click()
  await expect(page.getByText('au moins 12 caractères')).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  await sansDebordement(page)
})

test('sur téléphone, le fichier part par le menu de partage', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => { document.documentElement.dataset.partage = d.files![0].name } })
  })
  await creerFiche(page, 'Claire Exemple', '320 000')
  await ouvrir(page, 'sauvegarde', 'Sauvegarde')
  await page.reload()
  await page.getByLabel('Mot de passe du fichier', { exact: true }).fill(MDP)
  await page.getByRole('button', { name: 'Créer le fichier' }).click()
  await page.getByRole('button', { name: 'Envoyer ou ranger le fichier' }).click()
  await expect(page.getByText('Fichier envoyé')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-partage', /\.txt$/)
})
