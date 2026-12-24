import { EVOLUTION_PRIX, type Dpe, type Menage, type Zone } from './calc/baremes'
import type { Origine } from './calc/moteurs'
import type { LogementPTZ, Sexe, TvaRevente } from './calc/projets'
import type { Financement, VenteLiee } from './calc/vente'
import type { Exoneration } from './cession'
import { createContext, useContext } from 'react'

/** Les valeurs de départ, qui servent d'exemple. Un chiffre saisi une fois suit d'une calculette à l'autre. */
export const DEFAUT = {
  prix: 320_000, honoraires: 5, chargeAcquereur: false, sens: 'prix' as 'prix' | 'net',
  // plus-value
  achat: 210_000, origine: 'achat' as Origine, exoneration: 'aucune' as Exoneration, amortissementsDeduits: 0, annees: 12, cedants: 2, residencePrincipale: false, diagnostics: 0,
  acquisitionReelle: false, fraisAcquisition: 16_000, travauxReels: false, travauxVendeur: 20_000,
  // attente
  mois: 6, evolution: EVOLUTION_PRIX, interets: 350, chargesMois: 180, fonciere: 1_400,
  // financement
  revenus: 4_200, credits: 250, apport: 40_000, taux: 3.9, duree: 25, assurance: 0.3, montant: 250_000,
  dept: '69', neuf: false, primo: false, mobilier: 0,
  travauxAchat: 15_000, garantie: 1.3, fraisDossier: 1_000, offre: 305_000,
  // locatif
  prixLoc: 180_000, travauxLoc: 5_000, loyer: 950, vacance: 0.5, chargesLoc: 900, fonciereLoc: 1_000, gestion: 0, apportLoc: 40_000,
  // activité
  part: 75, cotisations: 25.6, fraisDossierVente: 150, versementLiberatoire: true, tmi: 11, ventes: 8,
  // estimation
  surface: 70, typeBien: 'appartement' as 'maison' | 'appartement', dpe: 'D' as Dpe, etat: 0, etage: 0, exterieur: 0, stationnement: 0, ajustement: 0,
  prixA: 285_000, surfaceA: 68, prixB: 262_000, surfaceB: 65, prixC: 318_000, surfaceC: 74,
  // prix affiché
  prixCompare: 300_000, menage: 'couple' as Menage,
  // stratégie de prix : écarts avec le prix du marché, délais en jours et négociation en %
  ecartHaut: 8, ecartBas: 3, prixHautBaisse: true, delaiHaut: 220, delaiJuste: 101, delaiBas: 30, negoHaut: 6.5, negoJuste: 4.8, negoBas: 2,
  // offres reçues
  nbOffres: 2, moisPerdus: 5,
  offre1Prix: 300_000, offre1Financement: 'accord' as Financement, offre1Apport: 60_000, offre1Revenus: 6_000, offre1Credits: 0, offre1Vente: 'non' as VenteLiee, offre1Mois: 3,
  offre2Prix: 312_000, offre2Financement: 'etude' as Financement, offre2Apport: 20_000, offre2Revenus: 5_000, offre2Credits: 0, offre2Vente: 'aVendre' as VenteLiee, offre2Mois: 4,
  offre3Prix: 290_000, offre3Financement: 'comptant' as Financement, offre3Apport: 0, offre3Revenus: 0, offre3Credits: 0, offre3Vente: 'non' as VenteLiee, offre3Mois: 2,
  // objections
  surenchere: 20_000, honorairesConcurrent: 3,
  // crédit en cours du vendeur
  capitalDu: 120_000, tauxPret: 1.8, exonereIndemnite: false, autresFrais: 1_000, mensualiteActuelle: 850,
  // acheter ou louer
  loyerActuel: 1_100, evolutionPrix: 0, evolutionLoyer: 1.5, placement: 2.5, chargesProprio: 2_400, evolutionCharges: 1.5, fraisRevente: 5,
  // foyer, prêt à taux zéro et aides
  revenuFiscal: 34_000, personnes: 3, zone: 'B1' as Zone, logementPTZ: 'collectif' as LogementPTZ, prixPTZ: 230_000, travauxPTZ: 60_000, idf: false,
  ecartTaux: 0.5,
  // prêt relais
  prixActuel: 320_000, prixNouveau: 350_000, quotiteRelais: 65, tauxRelais: 4.6, moisRelais: 12, franchiseTotale: false,
  // travaux et DPE
  travauxDpe: 45_000, dpeActuel: 'F' as Dpe, dpeVise: 'C' as Dpe,
  // comparatif fiscal
  meubles: 6_000, supplementMeuble: 10, comptabilite: 600, distribuer: true, tmiFoyer: 30,
  // courte durée
  nuitee: 85, occupation: 55, sejour: 3, menageSejour: 45, commissionPlateforme: 18.6, conciergerie: 0, chargesCourte: 180, residencePrincipaleLouee: false,
  // achat-revente
  achatAR: 150_000, travauxAR: 40_000, tvaTravaux: 10, reventeAR: 265_000, honorairesAR: 5, moisAR: 9, apportAR: 60_000, tauxAR: 5, chargesAR: 150,
  marchand: true, tvaRevente: 'exoneree' as TvaRevente, margeCible: 12,
  // viager
  valeurViager: 300_000, couple: false, sexe: 'femme' as Sexe, age: 75, sexeConjoint: 'homme' as Sexe, ageConjoint: 78, viagerOccupe: true, loyerViager: 1_000, bouquet: 30, tauxTechnique: 2,
  // soulte
  partSortant: 50, separation: true,
  // objectif
  revenuVise: 36_000, fraisFixes: 2_400, mandatsVendus: 50, estimationsGagnees: 40, visitesParVente: 12,
}
export type Dossier = typeof DEFAUT
export type Modifier = (m: Partial<Dossier>) => void

/** Lu et modifié par toutes les calculettes, avec ou sans client ouvert. */
export const DossierContexte = createContext<{
  d: Dossier
  modifier: Modifier
  /** Rend leur valeur de départ à ces champs. */
  effacer: (cles: (keyof Dossier)[]) => void
} | null>(null)
export const useDossier = () => useContext(DossierContexte)!
