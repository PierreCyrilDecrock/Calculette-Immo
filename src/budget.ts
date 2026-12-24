import { budgetTotal } from './calc/moteurs'
import type { Dossier } from './dossier'

export const notaire = (d: Dossier) => ({ dept: d.dept, neuf: d.neuf, primo: d.primo, mobilier: d.mobilier })

/** Budget d'achat complet, utilisé par la calculette, la fiche client et le PDF. */
export const budget = (d: Dossier) =>
  budgetTotal({ ...notaire(d), prix: d.prix, honorairesPct: d.honoraires, chargeAcquereur: d.chargeAcquereur, travaux: d.travauxAchat, garantiePct: d.garantie, dossier: d.fraisDossier, apport: d.apport })
