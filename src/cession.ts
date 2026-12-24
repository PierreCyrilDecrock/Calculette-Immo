import { venteImposable, type PlusValueEntree } from './calc/moteurs'
import type { Dossier } from './dossier'

export type Exoneration = 'aucune' | 'premiereVente' | 'retraite' | 'ehpad'

/** Exonérations totales, en dehors de la résidence principale. */
export const EXONERATIONS: Record<Exoneration, { nom: string; condition: string }> = {
  aucune: { nom: 'Aucune', condition: 'La vente de la résidence principale se règle plus haut.' },
  premiereVente: {
    nom: 'Première vente, pour se loger',
    condition: "Ne pas avoir été propriétaire de sa résidence principale depuis 4 ans, et utiliser le prix sous 24 mois pour acheter ou construire la sienne. L'exonération suit la part du prix réinvestie : le calcul suppose que tout l'est.",
  },
  retraite: {
    nom: 'Retraité ou invalide, revenus modestes',
    condition: "Pour une vente en 2026, revenu fiscal de référence de l'avant-dernière année jusqu'à 12 793 € pour une part, davantage avec des demi-parts.",
  },
  ehpad: {
    nom: 'Entrée en Ehpad',
    condition: "Ancien logement resté inoccupé, vendu dans les 2 ans de l'entrée. Pour une vente en 2026, revenu fiscal de référence jusqu'à 30 024 € pour une part.",
  },
}

/** Un bien reçu n'a pas de forfait : on retient les frais que le client a donnés. */
export const estRecu = (d: Dossier) => d.origine !== 'achat'

/** Ce que le dossier dit de la plus-value : la même base pour les calculettes Plus-value et Solde après vente. */
export const plusValueDuDossier = (d: Dossier): Omit<PlusValueEntree, 'prixVente' | 'fraisVente'> => ({
  prixAchat: d.achat, origine: d.origine, annees: d.annees, cedants: d.cedants, residencePrincipale: d.residencePrincipale,
  exoneration: d.exoneration !== 'aucune', amortissements: d.amortissementsDeduits,
  fraisAcquisition: estRecu(d) || d.acquisitionReelle ? d.fraisAcquisition : null,
  travaux: d.travauxReels ? d.travauxVendeur : null,
})

export const cession = (d: Dossier, annees = d.annees): PlusValueEntree =>
  ({ ...venteImposable(d.prix, d.honoraires, d.chargeAcquereur, d.diagnostics), ...plusValueDuDossier(d), annees })
