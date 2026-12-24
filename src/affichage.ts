import { createContext, useCallback, useContext, useState } from 'react'

const CLE = 'calculette-immo:masquees'

/** On retient les calculettes masquées, et non les visibles : une nouvelle calculette apparaît ainsi d'office. */
export function lireMasquees(): string[] {
  try {
    const l: unknown = JSON.parse(localStorage.getItem(CLE) ?? '[]')
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function useAffichageRacine() {
  const [masquees, setMasquees] = useState(lireMasquees)
  const regler = useCallback((ids: string[], visible: boolean) => {
    setMasquees((avant) => {
      const apres = avant.filter((id) => !ids.includes(id))
      if (!visible) apres.push(...ids)
      try {
        localStorage.setItem(CLE, JSON.stringify(apres))
      } catch { /* stockage indisponible : le choix vaut pour cette visite */ }
      return apres
    })
  }, [])
  return { masquees, regler }
}

export const AffichageContexte = createContext<ReturnType<typeof useAffichageRacine>>({ masquees: [], regler: () => {} })
export const useAffichage = () => useContext(AffichageContexte)
