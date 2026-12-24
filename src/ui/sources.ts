import { SOURCES, type CleSource, type Source } from '../calc/sources'
import type { Marche } from '../donnees'
import { dateLongue, pourcent } from '../format'

/** La source d'un chiffre, avec les taux du mandataire s'il les a relevés lui-même. */
export function sourceAffichee(cle: CleSource, marche: Marche): Source {
  const s: Source = SOURCES[cle]
  if (cle !== 'tauxCredit' || !marche.perso) return s
  return {
    ...s,
    regle: `Taux relevés le ${dateLongue(marche.releve)} : ${pourcent(marche.taux[15])} sur 15 ans, ${pourcent(marche.taux[20])} sur 20 ans et ${pourcent(marche.taux[25])} sur 25 ans. Le taux obtenu dépend du dossier et de la banque.`,
    lien: { nom: 'Meilleurtaux, baromètre des taux', url: s.lien!.url },
  }
}
