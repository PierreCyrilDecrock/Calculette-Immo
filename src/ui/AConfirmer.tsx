import type { Incertitude } from '../incertitudes'

export const Pastille = ({ par }: { par: string }) => <i className="repere confirmer">À confirmer par {par}</i>

/** Près du résultat : une pastille par personne à consulter, qui mène à l'explication. */
export function Pastilles({ points, cible }: { points: Incertitude[]; cible: string }) {
  return (
    <div className="pastilles">
      {[...new Set(points.map((p) => p.par))].map((par) => (
        <button key={par} type="button" onClick={() => document.getElementById(cible)?.scrollIntoView({ block: 'center' })}><Pastille par={par} /></button>
      ))}
    </div>
  )
}

export const PointsAConfirmer = ({ points }: { points: Incertitude[] }) => (
  <ul className="points">
    {points.map((p) => <li key={p.id}><b>{p.sujet}</b><Pastille par={p.par} /><p>{p.detail}</p></li>)}
  </ul>
)
