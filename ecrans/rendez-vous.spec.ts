import { expect, test, type Page } from '@playwright/test'
import { ouvrir } from './ouvrir'

/** Réponses inventées, au format des services publics : les tests ne dépendent pas du réseau. */
const LAT = 45.7725
const LON = 4.8312
const adresse = (label: string, type: string, citycode = '69381') => ({ geometry: { coordinates: [LON, LAT] }, properties: { id: `${citycode}_0001_${label.length}`, label, citycode, type } })
const vente = (i: number, prix: number, surface: number, metres: number, plus = {}) => ({
  id_mutation: `2026-${i}`, date_mutation: '2026-03-14', numero_disposition: '000001', nature_mutation: 'Vente', valeur_fonciere: prix, adresse_numero: i, adresse_suffixe: null, adresse_nom_voie: 'RUE INVENTEE',
  id_parcelle: `69381000AB000${i}`, lot1_numero: '4', type_local: 'Appartement', surface_reelle_bati: surface, nombre_pieces_principales: 3, nature_culture: null, surface_terrain: null, latitude: LAT + metres / 111_195, longitude: LON, ...plus,
})
const VENTES = [
  vente(1, 280_000, 70, 40), vente(2, 292_500, 65, 60), vente(3, 262_500, 75, 80), ...[4, 5, 6, 7, 8].map((i) => vente(i, 320_000, 80, 100 + i * 10)),
  vente(9, 70_000, 70, 20, { nature_mutation: 'Adjudication' }),
]
const dpe = (numero_dpe: string, etiquette_dpe: string, surface_habitable_logement: number, complement_adresse_logement: string) =>
  ({ numero_dpe, etiquette_dpe, surface_habitable_logement, complement_adresse_logement, type_batiment: 'appartement', date_etablissement_dpe: '2026-01-17', date_fin_validite_dpe: '2099-01-16', type_energie_principale_chauffage: 'Électricité' })
const risque = (libelle: string, commune: string, ici: string) => ({ libelle, present: true, libelleStatutCommune: commune, libelleStatutAdresse: ici, specifique: null })

async function simuler(page: Page, panne: { ventes?: boolean } = {}, ventes = VENTES) {
  const envoyes: string[] = []
  await page.route(/^https:\/\/(data\.geopf\.fr|www\.data\.gouv\.fr|tabular-api\.data\.gouv\.fr|data\.ademe\.fr|www\.georisques\.gouv\.fr)\//, (r) => {
    const u = new URL(r.request().url())
    envoyes.push(decodeURIComponent(u.href.replaceAll('+', ' ')))
    const json = (x: unknown) => r.fulfill({ json: x, headers: { 'access-control-allow-origin': '*' } })
    if (u.host === 'data.geopf.fr') {
      const q = u.searchParams.get('q')!
      return json({ features: q.includes('Strasbourg') ? [adresse('5 Rue Inventée 67000 Strasbourg', 'housenumber', '67482')] : q.includes('introuvable') ? [] : [adresse('40 Rue Inventée 69001 Lyon', 'housenumber'), adresse('Rue Inventée 69001 Lyon', 'street')] })
    }
    if (u.host === 'www.data.gouv.fr') return json({ resources: [{ id: 'f26', title: 'DVF 2026 (1er semestre)', extras: { 'analysis:parsing:parsing_table': 'x' } }] })
    if (u.host === 'tabular-api.data.gouv.fr') return panne.ventes ? r.fulfill({ status: 404 }) : json(ventes)
    if (u.host === 'data.ademe.fr') return json({ results: [dpe('A1', 'E', 71.2, '3e étage gauche'), dpe('A2', 'C', 54, '1er étage')] })
    return json({
      url: 'https://www.georisques.gouv.fr/mes-risques/rapport2', risquesNaturels: { a: risque('Retrait gonflement des argiles', 'Risque Existant - modéré', 'Risque Existant - faible'), b: risque('Inondation', 'Risque Existant', 'Risque non Connu') },
      risquesTechnologiques: { c: risque('Installations industrielles', 'Risque Concerne', 'Risque non Concerne') },
    })
  })
  return envoyes
}

const sansDebordement = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

async function chercher(page: Page, q: string) {
  await page.getByRole('textbox', { name: 'Adresse du bien' }).fill(q)
  await page.getByRole('button', { name: 'Chercher' }).click()
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test("une adresse mène aux ventes, au DPE et aux risques, puis à l'estimation", async ({ page }) => {
  const envoyes = await simuler(page)
  await page.goto('/')
  await page.getByRole('link', { name: /Préparer un rendez-vous/ }).click()
  await expect(page).toHaveTitle(/^Préparer un rendez-vous/)
  await sansDebordement(page)
  await page.getByRole('textbox', { name: 'Adresse du bien' }).fill('40 rue inventée lyon')
  expect(envoyes).toEqual([])
  await page.getByRole('button', { name: 'Chercher' }).click()
  await page.getByRole('button', { name: /^40 Rue Inventée/ }).click()

  // 4 000, 4 500, 3 500 puis cinq fois 4 000 € / m² ; la vente aux enchères ne compte pas.
  await expect(page.locator('.grand .sr')).toHaveText(/^4\s000\s€$/)
  await expect(page.locator('.bloc')).toContainText(/8\sventes d'appartements/)
  await expect(page.locator('.rendez-vous')).toContainText('Inondation')
  await sansDebordement(page)
  await page.getByRole('button', { name: /^Retenir le DPE E/ }).click()
  await expect(page.getByRole('button', { name: /^Retenir le DPE E/ })).toHaveText('Retenu')

  const cases = page.locator('.ventes').first().getByRole('checkbox')
  await expect(cases.nth(3)).toBeDisabled()
  await cases.nth(0).uncheck()
  await expect(page.getByRole('button', { name: /^Cochez encore 1/ })).toBeDisabled()
  await cases.nth(0).check()
  await expect(page.locator('.rendez-vous .alerte')).toHaveCount(0)
  await page.getByRole('button', { name: 'Estimer avec ces trois ventes' }).click()

  await expect(page).toHaveTitle(/^Estimation au m²/)
  // Médiane 4 000 € sur 70 m², DPE E en appartement : 280 000 € moins 4 %.
  await expect(page.locator('.grand .sr')).toHaveText(/268\s800/)
})

test("avec un client, rien n'est calculé sur la surface d'exemple, et son nom ne part pas", async ({ page }) => {
  const envoyes = await simuler(page)
  await ouvrir(page, 'clients', 'Mes clients')
  await page.getByRole('link', { name: 'Nouveau client' }).click()
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Claire Martin')
  await ouvrir(page, 'rendez-vous', 'Préparer un rendez-vous')
  await chercher(page, '40 rue inventée lyon')
  await page.getByRole('button', { name: /^40 Rue Inventée/ }).click()
  await expect(page.getByText('Indiquez le type de bien et sa surface')).toBeVisible()
  await page.getByRole('radio', { name: 'Appartement' }).check()
  const surface = page.getByRole('textbox', { name: 'Surface du bien' })
  await surface.fill('70')
  await surface.press('Enter')
  await expect(page.locator('.grand .sr')).toHaveText(/4\s000/)
  await page.getByRole('button', { name: 'Estimer avec ces trois ventes' }).click()
  await expect(page).toHaveTitle(/^Estimation au m²/)
  await expect(page.locator('.exemple')).toHaveCount(0)
  expect(envoyes.length).toBeGreaterThan(3)
  expect(envoyes.join(' ')).not.toMatch(/Claire|Martin/)
  // L'adresse est gardée dans la fiche.
  await page.reload()
  await ouvrir(page, 'rendez-vous', 'Préparer un rendez-vous')
  await expect(page.getByRole('textbox', { name: 'Adresse du bien' })).toHaveValue('40 Rue Inventée 69001 Lyon')
})

test('une panne, une adresse inconnue ou un département absent sont expliqués', async ({ page }) => {
  await simuler(page, { ventes: true })
  await ouvrir(page, 'rendez-vous', 'Préparer un rendez-vous')
  await chercher(page, 'introuvable')
  await expect(page.getByText('Aucune adresse trouvée')).toBeVisible()
  await chercher(page, '40 rue inventée lyon')
  await page.getByRole('button', { name: /^Rue Inventée/ }).click()
  await expect(page.getByRole('alert')).toContainText('Le fichier des ventes ne répond pas')
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
  await expect(page.getByText('Il faut le numéro dans la rue')).toBeVisible()
  await sansDebordement(page)
  await page.getByRole('button', { name: "Changer d'adresse" }).click()
  await chercher(page, '5 rue inventée Strasbourg')
  await page.getByRole('button', { name: /Strasbourg/ }).click()
  await expect(page.getByText('ne figurent pas dans le fichier public')).toBeVisible()
})

test('trois ventes loin du prix du secteur sont signalées', async ({ page }) => {
  // Les trois plus proches à 5 000 € / m², les cinq autres à 4 000 €.
  await simuler(page, {}, [1, 2, 3, 4, 5, 6, 7, 8].map((i) => vente(i, i <= 3 ? 350_000 : 280_000, 70, i * 30)))
  await ouvrir(page, 'rendez-vous', 'Préparer un rendez-vous')
  await chercher(page, '40 rue inventée lyon')
  await page.getByRole('button', { name: /^40 Rue Inventée/ }).click()
  await expect(page.locator('.rendez-vous .alerte')).toHaveText(/5\s000\s€ \/ m², soit 25 % de plus/)
})

test('tient sur un petit téléphone', async ({ page }) => {
  await simuler(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page, 'rendez-vous', 'Préparer un rendez-vous')
  await chercher(page, '40 rue inventée lyon')
  await page.getByRole('button', { name: /^40 Rue Inventée/ }).click()
  await expect(page.locator('.ventes li').first()).toBeVisible()
  await expect(page.locator('.dpe li').first()).toBeVisible()
  await sansDebordement(page)
})
