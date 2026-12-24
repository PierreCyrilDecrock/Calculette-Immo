import { outilBudget, outilCapacite, outilMensualite, outilNego, outilNotaire } from './acheteur'
import { outilDpe, outilLouer, outilPTZ, outilRelais, outilTaux } from './achat'
import { outilCommission, outilObjectif } from './activite'
import { outilLocatif } from './investisseur'
import { outilEstimation, outilImpact, outilSolde } from './mandat'
import { outilOffres } from './offres'
import { outilSoulte, outilViager } from './particulier'
import { outilCourte, outilFiscal, outilRevente } from './placement'
import { outilStrategie } from './strategie'
import type { Outil } from './type'
import { outilAttente, outilNet, outilPV } from './vendeur'

export const OUTILS: Outil[] = [
  outilNet, outilEstimation, outilSolde, outilPV, outilImpact, outilAttente, outilStrategie, outilOffres,
  outilCapacite, outilMensualite, outilNotaire, outilBudget, outilNego, outilPTZ, outilTaux, outilLouer, outilRelais, outilDpe,
  outilLocatif, outilFiscal, outilCourte, outilRevente,
  outilViager, outilSoulte,
  outilCommission, outilObjectif,
]
