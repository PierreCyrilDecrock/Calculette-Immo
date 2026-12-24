import { outilBudget, outilCapacite, outilMensualite, outilNego, outilNotaire } from './acheteur'
import { outilCommission } from './activite'
import { outilLocatif } from './investisseur'
import type { Outil } from './type'
import { outilAttente, outilNet, outilPV } from './vendeur'

export const OUTILS: Outil[] = [
  outilNet, outilPV, outilAttente,
  outilCapacite, outilMensualite, outilNotaire, outilBudget, outilNego,
  outilLocatif,
  outilCommission,
]
