import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Accueil, Page } from './App'
import { ecrans, essentiel, outil, placer, repartition } from './bilan'
import { budgetTotal } from './calc/moteurs'
import {
  dossierClient, dossierLibre, estVierge, initiales, lireClients, lireMarche, lireProfil, lireSaisi, MARCHE_DEFAUT, nouveauClient, PROFIL_VIDE, separer,
  type Client, type Marche, type Projet,
} from './donnees'
import { DEFAUT, DossierContexte, type Dossier } from './dossier'
import { aujourdhui, ETAT_VIDE, EtatContexte } from './etat'
import { estPrete, FAMILLE, FICHES, manquants, valeurChamp, visibles } from './fiche'
import { dateLongue, moisAnnee, quand } from './format'
import { Baremes } from './pages/Baremes'
import { Fiche } from './pages/Fiche'
import { contenuPdf, nomFichier, outilsPrets } from './pdf/contenu'
import { creerPdf } from './pdf/document'
import { OUTILS } from './tools'
import { solde } from './tools/mandat'
import { sourceAffichee } from './ui/sources'

beforeAll(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))

/** Les espaces insécables gênent la lecture des tests. */
const n = (s: string) => s.replace(/\u00a0/g, ' ')

const VENTE: Partial<Dossier> = { prix: 320_000, honoraires: 5, dept: '69', achat: 210_000, annees: 12, capitalDu: 120_000, tauxPret: 1.8, interets: 350, chargesMois: 180, fonciere: 1_400 }
const ACHAT: Partial<Dossier> = { revenus: 4_200, credits: 250, apport: 40_000, dept: '69', prix: 320_000 }
const LOCATION: Partial<Dossier> = { prixLoc: 180_000, travauxLoc: 5_000, dept: '69', loyer: 950, chargesLoc: 900, fonciereLoc: 1_000, apportLoc: 40_000 }
const SAISIS: Record<Projet, Partial<Dossier>> = { vendre: VENTE, acheter: ACHAT, investir: LOCATION }
const client = (projet: Projet = 'vendre', saisi = SAISIS[projet]): Client =>
  ({ ...nouveauClient('a', '2026-12-24'), nom: 'Claire et Julien Martin', projet, dossiers: { [projet]: saisi } })
const dossier = (projet: Projet, saisi: Partial<Dossier>) => dossierClient(DEFAUT, {}, projet, saisi)

describe('plus-value : deux calculettes, un seul impôt', () => {
  const fait = (d: Dossier, id: string, nom: string) => outil(id).resultat(d).faits.find((f) => f.nom === nom)!.valeur
  it("part de l'exemple qui montrait un écart", () => {
    expect(outil('plus-value').resultat(DEFAUT).valeur).toBeCloseTo(12_264.1, 0)
    expect(solde(DEFAUT).solde).toBeCloseTo(169_656, 0)
  })
  it.each([0, 3, 5, 8])('avec %s %% d’honoraires, quel que soit le payeur', (honoraires) => {
    for (const chargeAcquereur of [false, true])
      for (const diagnostics of [0, 450])
        for (const annees of [2, 12, 25])
          for (const residencePrincipale of [false, true]) {
            const d = { ...DEFAUT, honoraires, chargeAcquereur, diagnostics, annees, residencePrincipale }
            expect(solde(d).impot).toBeCloseTo(outil('plus-value').resultat(d).valeur)
            expect(fait(d, 'solde-vente', 'Impôt sur la plus-value')).toBe(`${Math.round(outil('plus-value').resultat(d).valeur).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')}\u00a0€`)
          }
  })
})

describe('dossier du client', () => {
  it("sépare ses chiffres de ceux du mandataire", () => {
    expect(separer({ prix: 1, part: 70, tmi: 30 })).toEqual({ personnel: { part: 70, tmi: 30 }, client: { prix: 1 } })
    const d = dossierClient(DEFAUT, { part: 90, prix: 999_000 }, 'vendre', VENTE)
    expect(d.part).toBe(90)
    expect(d.prix).toBe(320_000)
  })
  it('déduit du prix ce que la fiche ne demande pas', () => {
    const d = dossier('acheter', { ...ACHAT, prix: 200_000 })
    expect(d.prixCompare).toBe(190_000)
    expect(d.offre).toBe(190_000)
    expect(d.prixPTZ).toBe(200_000)
    expect(d.travauxAchat).toBe(0)
    const b = budgetTotal({ prix: 200_000, honorairesPct: 5, chargeAcquereur: false, travaux: 0, garantiePct: 1.3, dossier: 1_000, apport: 40_000, dept: '69', neuf: false, primo: false, mobilier: 0 })
    expect(d.montant).toBe(Math.round(b.emprunt))
  })
  it('laisse la main à une saisie explicite', () => {
    const d = dossier('acheter', { ...ACHAT, montant: 150_000, offre: 300_000, prixActuel: 250_000 })
    expect([d.montant, d.offre, d.prixActuel]).toEqual([150_000, 300_000, 250_000])
  })
  it('fait suivre le prix du bien à vendre tant que le relais ne le change pas', () => {
    expect(dossierLibre(DEFAUT, { prix: 400_000 }).prixActuel).toBe(400_000)
    expect(dossierLibre(DEFAUT, { prix: 400_000, prixActuel: 300_000 }).prixActuel).toBe(300_000)
  })
  it('résiste à une mémoire abîmée', () => {
    expect(lireSaisi({ prix: '320', apport: 10, inconnu: 1, fraisVente: 5, taux: NaN })).toEqual({ apport: 10 })
    for (const x of [null, 3, 'a', {}]) expect(lireClients(x)).toEqual([])
    expect(lireClients([null, { nom: 'sans id' }, { id: 'a', projet: 'louer', dossiers: { vendre: { prix: 1 }, autre: {} }, ouvertLe: 'hier' }]))
      .toEqual([{ id: 'a', nom: '', telephone: '', email: '', projet: 'vendre', dossiers: { vendre: { prix: 1 } }, ouvertLe: '2026-12-24' }])
    expect(lireClients([{ id: 'b', dossiers: null }])[0].dossiers).toEqual({})
    expect(lireClients(JSON.parse(JSON.stringify([client()])))).toEqual([client()])
    expect(lireProfil(null)).toEqual(PROFIL_VIDE)
    expect(lireProfil({ nom: 'A', logo: 'javascript:alert(1)', couleur: 'toString' })).toEqual({ ...PROFIL_VIDE, nom: 'A' })
  })
  it('reconnaît une fiche vierge et écrit les initiales', () => {
    expect(estVierge(nouveauClient('a', '2026-12-24'))).toBe(true)
    expect(estVierge(client())).toBe(false)
    expect(initiales(client())).toBe('CJ')
    expect(initiales({ ...client(), nom: 'élodie' })).toBe('É')
  })
})

describe('taux relevés par le mandataire', () => {
  const taux = { 15: 3.4, 20: 3.6, 25: 3.75 }
  it('sont repris, sauf s’ils sont invalides ou plus anciens que ceux de l’application', () => {
    expect(lireMarche({ taux, releve: '2027-01-10' })).toEqual({ taux, releve: '2027-01-10', perso: true })
    for (const x of [null, { taux }, { taux, releve: '2026-11-30' }, { taux: { 15: 3 }, releve: '2027-01-10' }, { taux: { ...taux, 20: 99 }, releve: '2027-01-10' }])
      expect(lireMarche(x)).toBe(MARCHE_DEFAUT)
  })
  it('se retrouvent dans la source affichée', () => {
    const marche: Marche = { taux, releve: '2027-01-10', perso: true }
    expect(n(sourceAffichee('tauxCredit', marche).regle)).toMatch(/10 janvier 2027.*3,75 % sur 25 ans/)
    expect(sourceAffichee('tauxCredit', MARCHE_DEFAUT).regle).toContain('3,90 %')
    expect(sourceAffichee('effort', marche).regle).toContain('35 %')
  })
})

describe('fiche', () => {
  it('ne demande que des chiffres connus des calculettes, une fois par projet', () => {
    for (const p of Object.keys(FICHES) as Projet[]) {
      const cles = FICHES[p].flatMap((s) => s.champs.map((c) => c.cle))
      expect(new Set(cles).size).toBe(cles.length)
      expect(cles.every((c) => c in DEFAUT)).toBe(true)
      const utiles = new Set(OUTILS.flatMap((o) => o.cles))
      expect(cles.filter((c) => !utiles.has(c))).toEqual([])
    }
  })
  it('ne présente aucune calculette comme prête sur une fiche vide', () => {
    for (const p of ['vendre', 'acheter', 'investir'] as const)
      expect(OUTILS.filter((o) => o.categorie !== 'activite' && estPrete(o, dossier(p, {}), {}))).toEqual([])
  })
  it.each([
    ['vendre', ['net-vendeur', 'solde-vente', 'plus-value', 'prix-affiche', 'cout-attente']],
    ['acheter', ['capacite-emprunt', 'mensualites', 'frais-notaire', 'budget-total', 'negociation', 'variation-taux']],
    ['investir', ['rentabilite']],
  ] as const)('%s : remplit les calculettes annoncées', (p, ids) =>
    expect(outilsPrets(client(p), dossier(p, SAISIS[p]), SAISIS[p]).map((o) => o.id)).toEqual(ids))
  it("n'exige ni l'achat ni l'impôt pour une résidence principale, ni taux sans crédit", () => {
    const saisi = { prix: 300_000, honoraires: 5, capitalDu: 0, residencePrincipale: true }
    expect(manquants(outil('solde-vente'), dossier('vendre', saisi), saisi)).toEqual([])
    expect(visibles('vendre', dossier('vendre', saisi)).flatMap((s) => s.champs.map((c) => c.cle))).not.toContain('achat')
  })
  it('écrit les valeurs avec leur unité', () => {
    const champs = visibles('vendre', dossier('vendre', VENTE)).flatMap((s) => s.champs)
    const v = (cle: string) => n(valeurChamp(champs.find((c) => c.cle === cle)!, dossier('vendre', VENTE)))
    expect([v('prix'), v('dept'), v('residencePrincipale'), v('interets'), v('cedants')]).toEqual(['320 000 €', '69 · Rhône et Lyon', 'Non', '350 € / mois', '2'])
  })
})

describe('bilan et présentation', () => {
  it.each(['vendre', 'acheter', 'investir'] as const)('%s : la répartition retombe sur le total', (p) => {
    for (const ajout of [{}, { apport: 0, apportLoc: 0 }, { apport: 900_000, apportLoc: 900_000 }, { chargeAcquereur: true }, { loyer: 2_000 }]) {
      const saisi = { ...SAISIS[p], ...ajout }
      const r = repartition(p, dossier(p, saisi), saisi)!
      expect(r.parts.reduce((t, x) => t + x.valeur, 0)).toBeCloseTo(r.total, 0)
      expect(r.parts.every((x) => x.valeur > 0)).toBe(true)
    }
  })
  it('annonce le même montant que la calculette', () => {
    expect(n(essentiel('vendre', dossier('vendre', VENTE), VENTE)!.valeur)).toBe('169 656 €')
    expect(n(essentiel('acheter', dossier('acheter', ACHAT), ACHAT)!.valeur)).toBe('243 276 €')
    for (const p of ['vendre', 'acheter', 'investir'] as const) {
      const d = dossier(p, SAISIS[p])
      const r = outil({ vendre: 'solde-vente', acheter: 'capacite-emprunt', investir: 'rentabilite' }[p]).resultat(d)
      expect(essentiel(p, d, SAISIS[p])!.valeur).toBe(r.format(r.valeur))
    }
  })
  it('dit ce qui manque quand la vente ne couvre pas le crédit', () => {
    const saisi = { ...VENTE, capitalDu: 400_000 }
    const d = dossier('vendre', saisi)
    expect(essentiel('vendre', d, saisi)!.titre).toContain('manque')
    expect(repartition('vendre', d, saisi)).toBeNull()
  })
  it('se limite à ce que la fiche permet de calculer', () => {
    expect(ecrans('vendre', dossier('vendre', {}), {})).toEqual([])
    expect(ecrans('acheter', dossier('acheter', {}), {})).toEqual([])
    expect(ecrans('investir', dossier('investir', {}), {})).toEqual([])
    const net = { prix: 300_000, honoraires: 5 }
    expect(ecrans('vendre', dossier('vendre', net), net).map((e) => e.genre)).toEqual(['chiffre'])
    const achat = { prix: 200_000, apport: 20_000, dept: '69' }
    expect(ecrans('acheter', dossier('acheter', achat), achat).map((e) => e.genre)).toEqual(['chiffre', 'pile'])
  })
  it.each(['vendre', 'acheter', 'investir'] as const)('%s : le curseur reste lisible sur toute sa course', (p) => {
    const liste = ecrans(p, dossier(p, SAISIS[p]), SAISIS[p])
    expect(liste.map((e) => e.genre)).toEqual(['chiffre', 'pile', 'glisse'])
    const g = liste[2]
    if (g.genre !== 'glisse') throw new Error()
    expect(g.depart).toBeGreaterThanOrEqual(g.min)
    expect(g.depart).toBeLessThanOrEqual(g.max)
    let avant = -1
    for (let i = g.min; i <= g.max; i++) {
      const r = g.calcul(i)
      expect(r.titre + r.valeur + r.suite).not.toMatch(/NaN|Infinity|undefined/)
      expect(r.hauteur).toBeGreaterThan(avant)
      avant = r.hauteur
    }
  })
  it("suit la calculette du coût de l'attente, y compris si les prix montent", () => {
    const g = (saisi: Partial<Dossier>) => {
      const e = ecrans('vendre', dossier('vendre', saisi), saisi).at(-1)!
      return e.genre === 'glisse' ? e.calcul(6) : null
    }
    expect(n(g(VENTE)!.valeur)).toBe('8 717 €')
    expect(g({ ...VENTE, evolution: 5 })!.titre).toContain('rapporterait')
  })
  it('place les étiquettes sans chevauchement ni débordement', () => {
    for (const centres of [[100, 300, 480, 490, 499], [2, 4, 6, 8, 300], [250]]) {
      const h = centres.map((_, i) => (i < 2 ? 66 : 34))
      const y = placer(centres, h, 500)
      y.forEach((v, i) => {
        expect(v).toBeGreaterThanOrEqual(i ? y[i - 1] + h[i - 1] : 0)
        expect(v + h[i]).toBeLessThanOrEqual(500)
      })
    }
  })
})

describe('PDF', () => {
  const contenu = (p: Projet = 'vendre', plus: Partial<Parameters<typeof contenuPdf>[0]> = {}) => {
    const saisi = SAISIS[p]
    const d = dossier(p, saisi)
    return contenuPdf({ client: client(p), d, saisi, choix: new Set(OUTILS.map((o) => o.id)), sources: true, mot: ' Merci. ', profil: { ...PROFIL_VIDE, nom: 'Agent Exemple', rsac: '123' }, marche: MARCHE_DEFAUT, jour: '2026-12-24', ...plus })
  }
  it("porte la mention, la date et la signature", () => {
    const c = contenu()
    expect(c.mention).toBe('Estimation non contractuelle, établie le 24 décembre 2026. Barèmes vérifiés le 24 décembre 2026.')
    expect(c.signature).toBe('Agent Exemple · RSAC 123')
    expect(c.mot).toBe('Merci.')
  })
  it('ne contient que les résultats choisis et prêts, avec leurs sources', () => {
    const c = contenu('vendre', { choix: new Set(['cout-attente', 'estimation']) })
    expect(c.vedette).toBeNull()
    expect(c.repartition).toBeNull()
    expect(c.blocs.map((b) => b.titre)).toEqual(["Coût de l'attente"])
    expect(c.blocs[0].faits.map((f) => n(f.valeur))).toEqual(['4 367 €', '8 717 €', '13 047 €', '17 360 €'])
    expect(c.regles.map((r) => r.titre)).toEqual(['Évolution des prix'])
    expect(c.regles[0].regle).not.toMatch(/appuyez-vous|votre hypothèse/i)
  })
  it('ne révèle jamais les chiffres du mandataire', () => {
    for (const p of ['vendre', 'acheter', 'investir'] as const)
      expect(contenu(p).blocs.map((b) => b.titre)).not.toContain('Commission nette')
  })
  it('distingue les hypothèses des chiffres donnés par le client, et tait ce qui manque', () => {
    const { indique } = contenu()
    expect(indique.find((i) => i.nom === 'Évolution des prix')).toMatchObject({ hypothese: true })
    expect(indique.find((i) => i.nom === "Prix d'achat")).toMatchObject({ hypothese: false })
    expect(indique.map((i) => i.nom)).not.toContain('Surface')
    expect(contenu('vendre', { sources: false }).indique).toEqual([])
  })
  it('nomme le fichier simplement', () => {
    expect(nomFichier(client())).toBe('votre-projet-de-vente-claire-et-julien-martin.pdf')
    expect(nomFichier({ ...client(), nom: '' })).toBe('votre-projet-de-vente.pdf')
  })
  it.each(['vendre', 'acheter', 'investir'] as const)('%s : crée un vrai document', (p) => {
    const brut = creerPdf(contenu(p, { mot: 'Un mot très long. '.repeat(60) }), { ...PROFIL_VIDE, nom: 'Agent Exemple', couleur: 'nuit' })
    expect(brut.getNumberOfPages()).toBeGreaterThan(1)
    expect(brut.output().startsWith('%PDF-')).toBe(true)
  })
  it('accepte une fiche et un profil sans nom', () =>
    expect(creerPdf(contenu('vendre', { client: { ...client(), nom: '' }, mot: '', profil: PROFIL_VIDE }), PROFIL_VIDE).getNumberOfPages()).toBeGreaterThan(1))
})

describe('écrans avec un client', () => {
  const rendre = (saisi: Partial<Dossier>, noeud: React.ReactNode, projet: Projet = 'vendre') => n(renderToStaticMarkup(
    <EtatContexte.Provider value={{ ...ETAT_VIDE, client: client(projet, saisi), saisi }}>
      <DossierContexte.Provider value={{ d: dossier(projet, saisi), modifier: () => {}, effacer: () => {} }}>{noeud}</DossierContexte.Provider>
    </EtatContexte.Provider>))
  it("met en avant la famille du client et cache les chiffres d'exemple", () => {
    const html = rendre(ACHAT, <Accueil />, 'acheter')
    expect(html.indexOf('famille-acheteur')).toBeLessThan(html.indexOf('famille-vendeur'))
    expect(html).toContain('À compléter')
    expect(html).toContain('243 276 €')
    expect(html).toContain('Claire et Julien Martin')
  })
  it("prévient, et n'envoie rien, tant que le résultat repose sur l'exemple", () => {
    const vide = rendre({ prix: 300_000 }, <Page outil={outil('plus-value')} />)
    expect(vide).toContain("Exemple, pas encore le chiffre du client")
    expect(vide).toContain('honoraires, prix d')
    expect(vide).not.toContain('Envoyer au client')
    const plein = rendre(VENTE, <Page outil={outil('plus-value')} />)
    expect(plein).not.toContain('Exemple, pas encore')
    expect(plein).toContain('Envoyer au client')
  })
  it('laisse vides les champs que le client n’a pas renseignés', () => {
    const html = rendre({}, <Fiche />)
    expect(html).not.toContain('320 000')
    expect(html).toContain('À compléter')
    expect(rendre(VENTE, <Fiche />)).toContain('169 656 €')
  })
  it('compte les barèmes à revoir selon la date', () => {
    expect(rendre({}, <Baremes jour="2026-12-24" />)).toContain('Tout est à jour')
    expect(rendre({}, <Baremes jour="2027-01-01" />)).toContain('4 barèmes à revoir')
    expect(rendre({}, <Baremes jour="2030-01-01" />)).toContain('9 barèmes à revoir')
  })
  it('associe chaque projet à une famille de calculettes', () => {
    for (const f of Object.values(FAMILLE)) expect(OUTILS.some((o) => o.categorie === f)).toBe(true)
  })
})

describe('dates', () => {
  it('s’écrivent en français', () => {
    expect(dateLongue('2027-01-01')).toBe('1er janvier 2027')
    expect(moisAnnee('2026-08-31')).toBe('août 2026')
    expect(aujourdhui(new Date(2027, 0, 5, 0, 10))).toBe('2027-01-05')
    expect(quand('2026-12-24', '2026-12-24')).toBe("aujourd'hui")
    expect(quand('2026-12-31', '2027-01-01')).toBe('hier')
    expect(quand('2026-12-18', '2026-12-24')).toBe('le 18 décembre 2026')
  })
})
