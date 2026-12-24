import type { Projet } from './donnees'
import type { Dossier } from './dossier'
import { estPrete } from './fiche'
import { eur, eurSigne, nombre, pourcent } from './format'
import { OUTILS } from './tools'
import { budget } from './budget'
import { capacite } from './tools/acheteur'
import { locatif } from './tools/investisseur'
import { solde } from './tools/mandat'
import { attente } from './tools/vendeur'

/** Une répartition : la première part est celle qui revient au client, quand il y en a une. */
export interface Part { nom: string; valeur: number; pourVous?: boolean }
export interface Repartition { titre: string; total: number; nomTotal: string; parts: Part[] }

export type Ecran =
  | { genre: 'chiffre'; titre: string; valeur: string; suite: string }
  | ({ genre: 'pile' } & Repartition)
  | {
    genre: 'glisse'; min: number; max: number; depart: number; reglage: string; unite: string; aide: string
    calcul: (n: number) => { titre: string; valeur: string; suite: string; hauteur: number }
  }

export const outil = (id: string) => OUTILS.find((o) => o.id === id)!

/** Où va l'argent, selon le projet. Absent tant que la fiche ne permet pas de le calculer. */
export function repartition(projet: Projet, d: Dossier, saisi: Partial<Dossier>): Repartition | null {
  const garder = (parts: Part[]) => parts.filter((p) => p.valeur >= 0.5)
  if (projet === 'vendre') {
    if (!estPrete(outil('solde-vente'), d, saisi)) return null
    const s = solde(d)
    // Si la vente ne couvre pas tout, le prix ne se partage plus : on ne montre pas un total faux.
    if (s.solde < 0) return null
    return {
      titre: `Où vont vos ${eur(d.prix)}`, total: d.prix, nomTotal: 'Prix de vente',
      parts: garder([
        { nom: 'Pour vous', valeur: s.solde, pourVous: true },
        { nom: 'Crédit remboursé', valeur: d.capitalDu },
        { nom: 'Honoraires', valeur: s.honoraires },
        { nom: 'Impôt', valeur: s.impot },
        { nom: 'Autres frais', valeur: s.indemnite + d.autresFrais + d.diagnostics },
      ]),
    }
  }
  if (projet === 'acheter') {
    if (!estPrete(outil('budget-total'), d, saisi)) return null
    const b = budget(d)
    return {
      titre: `Ce que couvrent vos ${eur(b.total)}`, total: b.total, nomTotal: 'Budget total',
      parts: garder([
        { nom: 'Prix du bien', valeur: b.bien, pourVous: true },
        { nom: 'Frais de notaire', valeur: b.notaire },
        { nom: 'Honoraires', valeur: b.honoraires },
        { nom: 'Travaux', valeur: b.travaux },
        { nom: 'Frais de banque', valeur: b.garantie + b.dossier },
      ]),
    }
  }
  if (!estPrete(outil('rentabilite'), d, saisi)) return null
  const r = locatif(d)
  const frais = [
    { nom: 'Crédit', valeur: r.mois.credit },
    { nom: 'Taxe foncière', valeur: r.mois.fonciere },
    { nom: 'Charges', valeur: r.mois.charges },
    { nom: 'Mois sans locataire', valeur: r.mois.vacance },
    { nom: 'Gestion', valeur: r.mois.gestion },
  ]
  return r.cashflow >= 0
    ? { titre: `Où va le loyer de ${eur(d.loyer)}`, total: d.loyer, nomTotal: 'Loyer du mois', parts: garder([{ nom: 'Pour vous', valeur: r.cashflow, pourVous: true }, ...frais]) }
    : { titre: 'Ce que coûte le bien chaque mois', total: d.loyer - r.cashflow, nomTotal: 'Coût du mois', parts: garder(frais) }
}

/** Le résultat à retenir du rendez-vous. */
export function essentiel(projet: Projet, d: Dossier, saisi: Partial<Dossier>): { titre: string; valeur: string; suite: string } | null {
  const pret = (id: string) => estPrete(outil(id), d, saisi)
  if (projet === 'vendre') {
    if (pret('solde-vente')) {
      const s = solde(d).solde
      return { titre: `Une fois tout payé, il vous ${s >= 0 ? 'reste' : 'manque'}`, valeur: eur(Math.abs(s)), suite: `pour une vente à ${eur(d.prix)}.` }
    }
    if (pret('net-vendeur')) return { titre: 'Honoraires déduits, vous recevez', valeur: eur(d.prix * (1 - d.honoraires / 100)), suite: `pour une vente à ${eur(d.prix)}.` }
    return null
  }
  if (projet === 'acheter') {
    if (pret('capacite-emprunt')) {
      const c = capacite(d)
      return { titre: "Vous pouvez viser un bien jusqu'à", valeur: eur(c.prix), suite: c.capital > 0 ? `en empruntant ${eur(c.capital)} sur ${d.duree} ans, sous réserve de l'accord de la banque.` : 'sans emprunt, avec votre apport.' }
    }
    if (pret('budget-total')) return { titre: 'Votre achat, tout compris', valeur: eur(budget(d).total), suite: `pour un bien à ${eur(d.prix)}.` }
    return null
  }
  if (!pret('rentabilite')) return null
  const r = locatif(d)
  return { titre: 'Votre bien rapporte, charges déduites', valeur: pourcent(r.nette), suite: `par an avant impôt, avec un cash-flow de ${eurSigne(r.cashflow)} par mois.` }
}

const BIENTOT = 12

/** Les écrans montrés au client : un seul message par écran. */
export function ecrans(projet: Projet, d: Dossier, saisi: Partial<Dossier>): Ecran[] {
  const liste: Ecran[] = []
  const e = essentiel(projet, d, saisi)
  if (e) liste.push({ genre: 'chiffre', ...e })
  const r = repartition(projet, d, saisi)
  if (r) liste.push({ genre: 'pile', ...r })

  if (projet === 'vendre' && estPrete(outil('cout-attente'), d, saisi))
    liste.push({
      genre: 'glisse', min: 1, max: BIENTOT, depart: Math.min(BIENTOT, d.mois), reglage: "Mois d'attente", unite: 'mois',
      aide: d.evolution === 0 ? 'Avec des prix supposés stables.' : `Avec une ${d.evolution < 0 ? 'baisse' : 'hausse'} des prix supposée de ${nombre(Math.abs(d.evolution))} % par an.`,
      calcul: (n) => {
        const c = attente(d, n).total
        return { titre: `Attendre ${n} mois vous ${c >= 0 ? 'coûterait' : 'rapporterait'}`, valeur: eur(Math.abs(c)), suite: `soit ${eur((Math.abs(c) / n) * 12 / 365)} par jour.`, hauteur: Math.abs(c) }
      },
    })
  if (projet === 'acheter' && estPrete(outil('capacite-emprunt'), d, saisi) && capacite(d).capital > 0)
    liste.push({
      genre: 'glisse', min: 10, max: 25, depart: Math.max(10, d.duree), reglage: 'Durée du prêt', unite: 'ans', aide: `Au taux de ${nombre(d.taux)} %, assurance comprise, sous réserve de l'accord de la banque.`,
      calcul: (n) => {
        const c = capacite(d, n)
        return { titre: `Sur ${n} ans, vous pouvez viser jusqu'à`, valeur: eur(c.prix), suite: `avec ${eur(c.mensualiteMax)} par mois.`, hauteur: c.prix }
      },
    })
  if (projet === 'investir' && estPrete(outil('rentabilite'), d, saisi) && locatif(d).nette > 0)
    liste.push({
      genre: 'glisse', min: 0, max: 15, depart: 5, reglage: 'Baisse du prix', unite: '%', aide: "Rentabilité nette, avant impôt sur les loyers.",
      calcul: (n) => {
        const prixLoc = d.prixLoc * (1 - n / 100)
        const nette = locatif({ ...d, prixLoc }).nette
        return { titre: n === 0 ? 'Au prix demandé, le bien rapporte' : `Négocié ${n} % moins cher, il rapporte`, valeur: pourcent(nette), suite: `par an, pour un prix de ${eur(prixLoc)}.`, hauteur: nette }
      },
    })
  return liste
}

/** Place des étiquettes l'une sous l'autre, au plus près de leur part, sans chevauchement. */
export function placer(centres: number[], hauteurs: number[], total: number) {
  const y: number[] = []
  let bas = 0
  centres.forEach((c, i) => {
    y[i] = Math.max(bas, c - hauteurs[i] / 2)
    bas = y[i] + hauteurs[i]
  })
  let plafond = total
  for (let i = y.length - 1; i >= 0; i--) {
    y[i] = Math.min(y[i], plafond - hauteurs[i])
    plafond = y[i]
  }
  return y
}
