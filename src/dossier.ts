import type { Dpe, Menage, Zone } from './calc/baremes'
import type { LogementPTZ, Sexe, TvaRevente } from './calc/projets'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

/** Un seul dossier pour toute l'application : un chiffre saisi une fois suit d'une calculette à l'autre. */
export const DEFAUT = {
  prix: 320_000, honoraires: 5, chargeAcquereur: false, sens: 'prix' as 'prix' | 'net',
  // plus-value
  achat: 210_000, annees: 12, cedants: 2, residencePrincipale: false, fraisVente: 0,
  acquisitionReelle: false, fraisAcquisition: 16_000, travauxReels: false, travauxVendeur: 20_000,
  // attente
  mois: 6, evolution: -3, interets: 350, chargesMois: 180, fonciere: 1_400,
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
  // crédit en cours du vendeur
  capitalDu: 120_000, tauxPret: 1.8, exonereIndemnite: false, autresFrais: 1_000, mensualiteActuelle: 850,
  // acheter ou louer
  loyerActuel: 1_100, evolutionPrix: 1, evolutionLoyer: 1.5, placement: 2.5, chargesProprio: 2_400, fraisRevente: 5,
  // foyer, prêt à taux zéro et aides
  revenuFiscal: 34_000, personnes: 3, zone: 'B1' as Zone, logementPTZ: 'collectif' as LogementPTZ, prixPTZ: 230_000, travauxPTZ: 60_000, idf: false,
  ecartTaux: 0.5,
  // prêt relais
  prixNouveau: 350_000, quotiteRelais: 65, tauxRelais: 4.6, moisRelais: 12, franchiseTotale: false,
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

const CLE = 'calculette-immo:dossier'

function lire(): Dossier {
  try {
    const sauve = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Record<string, unknown>
    // Ancienne valeur de départ de la garantie, remplacée après vérification de la source.
    if (sauve.garantie === 1.2) delete sauve.garantie
    // On ne garde que les champs connus et du bon type, pour survivre aux changements de version.
    const valides = Object.entries(sauve).filter(([k, v]) => k in DEFAUT && typeof v === typeof DEFAUT[k as keyof Dossier])
    return { ...DEFAUT, ...Object.fromEntries(valides) }
  } catch {
    return DEFAUT
  }
}

export function useDossierRacine() {
  const [d, setD] = useState(lire)
  const modifier = useCallback<Modifier>((m) => setD((avant) => ({ ...avant, ...m })), [])
  useEffect(() => {
    try {
      // Seuls les champs modifiés sont gardés : une valeur de départ corrigée profite ainsi à tous.
      localStorage.setItem(CLE, JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== DEFAUT[k as keyof Dossier]))))
    } catch { /* stockage indisponible : l'application fonctionne sans mémoire */ }
  }, [d])
  return { d, modifier }
}

export const DossierContexte = createContext<{ d: Dossier; modifier: Modifier } | null>(null)
export const useDossier = () => useContext(DossierContexte)!
