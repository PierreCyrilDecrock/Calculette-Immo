import { MICRO } from '../calc/baremes'
import { commissionNette } from '../calc/moteurs'
import { useDossier, type Dossier } from '../dossier'
import { eur, nombre, pluriel, pourcent } from '../format'
import { Choix, Curseur, Plus } from '../ui/champs'
import { Anneau } from '../ui/graphiques'
import { Prix } from './communs'
import type { Outil } from './type'

const commission = (d: Dossier) =>
  commissionNette({
    honorairesTTC: (d.prix * d.honoraires) / 100, partPct: d.part, frais: d.fraisDossierVente,
    versementLiberatoire: d.versementLiberatoire, tmi: d.tmi, ventes: d.ventes,
  })

function Champs() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix />
      <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" aide={`Soit ${eur((d.prix * d.honoraires) / 100)} TTC`} />
      <Curseur label="Votre part des honoraires" valeur={d.part} onChange={(part) => modifier({ part })} min={30} max={100} pas={1} unite="%" aide="Selon le barème de votre réseau, sur le montant hors taxes" />
      <Curseur label="Ventes par an" valeur={d.ventes} onChange={(v) => modifier({ ventes: Math.round(v) })} min={1} max={40} limite={200} pas={1} unite="" />
      <Plus titre="Impôt et frais">
        <Choix label="Impôt sur le revenu" valeur={d.versementLiberatoire ? 1 : 0} onChange={(c) => modifier({ versementLiberatoire: c === 1 })} options={[[1, 'Libératoire 2,2 %'], [0, 'Barème']]} />
        {!d.versementLiberatoire && <Choix label="Tranche d'imposition" valeur={d.tmi} onChange={(tmi) => modifier({ tmi })} options={[[0, '0 %'], [11, '11 %'], [30, '30 %'], [41, '41 %']]} />}
        <Curseur label="Frais par vente" valeur={d.fraisDossierVente} onChange={(fraisDossierVente) => modifier({ fraisDossierVente })} min={0} max={2_000} limite={50_000} pas={10} aide="Photos, déplacements, annonces" />
      </Plus>
    </>
  )
}

function Visuel() {
  const { d } = useDossier()
  const c = commission(d)
  return (
    <>
      <Anneau
        centre={eur(c.net)} sousCentre="pour vous"
        parts={[
          { nom: 'Votre revenu net', valeur: c.net, couleur: 'var(--s4)' },
          { nom: 'Part du réseau', valeur: c.reseau, couleur: 'var(--s1)' },
          { nom: 'TVA', valeur: c.tva, couleur: 'var(--s2)' },
          { nom: 'Cotisations, impôt et frais', valeur: c.cotisations + c.impot + c.frais, couleur: 'var(--s3)' },
        ]}
      />
      {c.caAnnuel > MICRO.plafondCA ? (
        <p className="alerte"><b>Plafond dépassé.</b> {pluriel(d.ventes, 'vente')} représentent {eur(c.caAnnuel)} de commissions, au-delà des {eur(MICRO.plafondCA)} de la micro-entreprise. Au régime réel, le calcul change.</p>
      ) : c.caAnnuel > MICRO.seuilTVA && (
        <p className="alerte"><b>TVA à facturer.</b> Avec {eur(c.caAnnuel)} de commissions par an, vous dépassez la franchise de {eur(MICRO.seuilTVA)}. La TVA facturée au réseau est reversée à l'État : votre net ne change pas.</p>
      )}
    </>
  )
}

export const outilCommission: Outil = {
  id: 'commission-nette',
  titre: 'Commission nette',
  accroche: 'Ce qui vous reste après une vente',
  categorie: 'activite',
  cles: ['prix', 'honoraires', 'part', 'ventes', 'versementLiberatoire', 'tmi', 'fraisDossierVente'],
  resultat: (d) => {
    const c = commission(d)
    const ttc = (d.prix * d.honoraires) / 100
    return {
      label: 'Net pour vous, par vente',
      valeur: c.net,
      format: eur,
      phrase: `Avec ${pluriel(d.ventes, 'vente')} comme celle-ci, il vous reste ${eur(c.netAnnuel / 12)} par mois.`,
      faits: [
        { nom: 'Commission brute HT', valeur: eur(c.commission) },
        { nom: 'Net sur un an', valeur: eur(c.netAnnuel) },
        { nom: 'Part des honoraires TTC', valeur: ttc > 0 ? pourcent((c.net / ttc) * 100) : '0\u00a0%' },
      ],
    }
  },
  Champs,
  Visuel,
  titreVisuel: "Le partage des honoraires",
  note: `Agent commercial en micro-entreprise : ${nombre(MICRO.cotisations)} % de cotisations et ${nombre(MICRO.formation)} % de formation, taux 2026, sans réduction Acre. Le versement libératoire dépend des revenus du foyer. Au barème, l'impôt porte sur 66 % des commissions. Hors abonnement au réseau et cotisation foncière des entreprises.`,
}
