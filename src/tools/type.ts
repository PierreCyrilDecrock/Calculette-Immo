import type { ComponentType } from 'react'
import type { CleSource } from '../calc/sources'
import type { Dossier } from '../dossier'

export type Categorie = 'vendeur' | 'acheteur' | 'investisseur' | 'particulier' | 'activite'

export const CATEGORIES: { id: Categorie; nom: string; phrase: string }[] = [
  { id: 'vendeur', nom: 'Vendeurs', phrase: 'Obtenir le mandat au bon prix' },
  { id: 'acheteur', nom: 'Acheteurs', phrase: "Cadrer le budget et déclencher l'offre" },
  { id: 'investisseur', nom: 'Investisseurs', phrase: 'Prouver que le bien rapporte' },
  { id: 'particulier', nom: 'Cas particuliers', phrase: 'Viager, séparation, succession' },
  { id: 'activite', nom: 'Mon activité', phrase: 'Savoir ce qui vous reste' },
]

export interface Resultat {
  label: string
  valeur: number
  format: (n: number) => string
  /** La phrase à dire au client. */
  phrase: string
  faits: { nom: string; valeur: string }[]
}

export interface Outil {
  id: string
  titre: string
  accroche: string
  categorie: Categorie
  /** Champs remis à zéro par « Réinitialiser ». */
  cles: (keyof Dossier)[]
  resultat: (d: Dossier) => Resultat
  Champs: ComponentType
  Visuel: ComponentType
  titreVisuel: string
  sources: CleSource[]
  note: string
}
