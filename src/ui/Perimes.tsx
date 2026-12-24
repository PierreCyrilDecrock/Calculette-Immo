import type { Perime } from '../calc/echeances'
import { dateLongue } from '../format'

/** Prévient qu'un taux ou un barème date trop, et mène à la page qui les détaille. */
export function Perimes({ liste, resultat = false }: { liste: Perime[]; resultat?: boolean }) {
  if (!liste.length) return null
  const un = liste.length === 1
  return (
    <div className="perimes">
      <p>
        <b>{un ? 'Un barème date trop.' : `${liste.length} barèmes datent trop.`}</b>{' '}
        {resultat ? "Ce résultat en dépend : vérifiez-le avant de l'annoncer." : 'Les résultats qui en dépendent peuvent être inexacts.'}
      </p>
      <p>{un ? `${liste[0].nom}, à revoir depuis le ${dateLongue(liste[0].depuis)}.` : `À revoir : ${liste.map((p) => p.nom).join(', ')}.`}</p>
      <a href="#baremes">Voir les taux et barèmes</a>
    </div>
  )
}
