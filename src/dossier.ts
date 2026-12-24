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
