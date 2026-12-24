import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Fait glisser une série de valeurs vers leur cible, avec un ressort sans rebond.
 * Si la longueur de la série change, elle est remplacée d'un coup.
 */
export function useAnime(cible: number[], depuisZero = false): number[] {
  const [valeurs, setValeurs] = useState(() => (depuisZero && !mouvementReduit() ? cible.map(() => 0) : cible))
  const etat = useRef({ v: valeurs, vit: cible.map(() => 0), t: 0, id: 0 })
  const cle = cible.join('|')

  useEffect(() => {
    const s = etat.current
    if (mouvementReduit() || s.v.length !== cible.length) {
      s.v = cible
      s.vit = cible.map(() => 0)
      setValeurs(cible)
      return
    }
    const RAIDEUR = 170
    const FREIN = 2 * Math.sqrt(RAIDEUR)
    s.t = performance.now()
    const pas = (t: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (t - s.t) / 1000))
      s.t = t
      let fini = true
      s.v = s.v.map((v, i) => {
        const ecart = cible[i] - v
        s.vit[i] += (RAIDEUR * ecart - FREIN * s.vit[i]) * dt
        const suivant = v + s.vit[i] * dt
        const seuil = Math.max(0.002, Math.abs(cible[i]) * 0.0004)
        if (Math.abs(ecart) < seuil && Math.abs(s.vit[i]) < seuil * 20) {
          s.vit[i] = 0
          return cible[i]
        }
        fini = false
        return suivant
      })
      setValeurs(s.v)
      if (!fini) s.id = requestAnimationFrame(pas)
    }
    s.id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(s.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle])

  return valeurs.length === cible.length ? valeurs : cible
}

export function useLargeur<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [largeur, setLargeur] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current!
    setLargeur(el.clientWidth)
    const ro = new ResizeObserver(() => setLargeur(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, largeur] as const
}
