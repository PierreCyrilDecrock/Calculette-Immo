import { MICRO } from '../calc/baremes'
import { commissionNette } from '../calc/moteurs'
import { objectifAnnuel } from '../calc/projets'
import { useDossier, type Dossier } from '../dossier'
import { eur, nombre, pluriel, pourcent } from '../format'
import { Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Anneau, Cascade } from '../ui/graphiques'
import { Prix } from './communs'
import type { Outil } from './type'

const commission = (d: Dossier) =>
  commissionNette({
    honorairesTTC: (d.prix * d.honoraires) / 100, partPct: d.part, cotisationsPct: d.cotisations, frais: d.fraisDossierVente,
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
      <Curseur
        label="Cotisations Urssaf" valeur={d.cotisations} onChange={(cotisations) => modifier({ cotisations })} min={0} max={50} pas={0.1} unite="%" info="cotisations"
        aide={Math.abs(d.cotisations - MICRO.cotisations) > 0.001
          ? <button type="button" className="lien" onClick={() => modifier({ cotisations: MICRO.cotisations })}>Revenir au taux officiel 2026 : {nombre(MICRO.cotisations)} %</button>
          : 'Taux officiel 2026 en BNC, hors formation professionnelle'}
      />
      <Plus titre="Impôt et frais">
        <Choix label="Impôt sur le revenu" info="impotMicro" valeur={d.versementLiberatoire ? 1 : 0} onChange={(c) => modifier({ versementLiberatoire: c === 1 })} options={[[1, 'Libératoire 2,2 %'], [0, 'Barème']]} />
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
          { nom: 'Cotisations, impôt et frais', valeur: c.cotisations + c.formation + c.impot + c.frais, couleur: 'var(--s3)' },
        ]}
      />
      <h3>De la commission au net</h3>
      <dl className="lignes">
        <div><dt>Commission brute HT</dt><dd>{eur(c.commission)}</dd></div>
        <div><dt>Cotisations Urssaf, {nombre(d.cotisations)} %<Info cle="cotisations" /></dt><dd>−{'\u00a0'}{eur(c.cotisations)}</dd></div>
        <div><dt>Formation, {nombre(MICRO.formation)} %<Info cle="formation" /></dt><dd>−{'\u00a0'}{eur(c.formation)}</dd></div>
        <div><dt>{d.versementLiberatoire ? `Impôt libératoire, ${nombre(MICRO.versementLiberatoire)} %` : `Impôt au barème, tranche à ${d.tmi} %`}<Info cle="impotMicro" /></dt><dd>−{'\u00a0'}{eur(c.impot)}</dd></div>
        <div><dt>Frais par vente</dt><dd>−{'\u00a0'}{eur(c.frais)}</dd></div>
        <div><dt><b>Net pour vous</b></dt><dd>{eur(c.net)}</dd></div>
      </dl>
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
  cles: ['prix', 'honoraires', 'part', 'cotisations', 'ventes', 'versementLiberatoire', 'tmi', 'fraisDossierVente'],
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
  sources: ['cotisations', 'formation', 'impotMicro', 'plafondMicro', 'seuilTVA'],
  titreVisuel: "Le partage des honoraires",
  note: `Agent commercial en micro-entreprise : cotisations et formation calculées sur les commissions encaissées, sans réduction Acre. Le versement libératoire dépend des revenus du foyer. Au barème, l'impôt porte sur 66 % des commissions. Hors abonnement au réseau et cotisation foncière des entreprises.`,
}

/* ---------- Objectif annuel ---------- */

const objectif = (d: Dossier) =>
  objectifAnnuel({
    revenuVise: d.revenuVise, fraisFixes: d.fraisFixes, mandatsVendus: d.mandatsVendus, estimationsGagnees: d.estimationsGagnees, visitesParVente: d.visitesParVente,
    commission: {
      honorairesTTC: (d.prix * d.honoraires) / 100, partPct: d.part, cotisationsPct: d.cotisations, frais: d.fraisDossierVente,
      versementLiberatoire: d.versementLiberatoire, tmi: d.tmi,
    },
  })

function ChampsObjectif() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Revenu net visé" valeur={d.revenuVise} onChange={(revenuVise) => modifier({ revenuVise })} min={6_000} max={150_000} limite={1_000_000} pas={500} unite="€ / an" aide={`Soit ${eur(d.revenuVise / 12)} par mois`} />
      <Prix label="Prix de vente moyen" />
      <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" />
      <Curseur label="Votre part des honoraires" valeur={d.part} onChange={(part) => modifier({ part })} min={30} max={100} pas={1} unite="%" />
      <Plus titre="Vos ratios">
        <Curseur label="Mandats vendus" info="ratios" valeur={d.mandatsVendus} onChange={(mandatsVendus) => modifier({ mandatsVendus })} min={5} max={100} pas={1} unite="sur 100" />
        <Curseur label="Estimations transformées en mandat" info="ratios" valeur={d.estimationsGagnees} onChange={(estimationsGagnees) => modifier({ estimationsGagnees })} min={5} max={100} pas={1} unite="sur 100" />
        <Curseur label="Visites pour une vente" info="ratios" valeur={d.visitesParVente} onChange={(visitesParVente) => modifier({ visitesParVente })} min={1} max={40} limite={200} pas={1} unite="" />
      </Plus>
      <Plus titre="Frais et cotisations">
        <Curseur label="Frais fixes" valeur={d.fraisFixes} onChange={(fraisFixes) => modifier({ fraisFixes })} min={0} max={20_000} limite={500_000} pas={100} unite="€ / an" aide="Réseau, assurance, téléphone, véhicule" />
        <Curseur label="Frais par vente" valeur={d.fraisDossierVente} onChange={(fraisDossierVente) => modifier({ fraisDossierVente })} min={0} max={2_000} limite={50_000} pas={10} />
        <Curseur label="Cotisations Urssaf" valeur={d.cotisations} onChange={(cotisations) => modifier({ cotisations })} min={0} max={50} pas={0.1} unite="%" info="cotisations" />
      </Plus>
    </>
  )
}

function VisuelObjectif() {
  const { d } = useDossier()
  const o = objectif(d)
  if (!o) return <p className="alerte"><b>Objectif hors d'atteinte.</b> Avec ces chiffres, une vente ne laisse aucun revenu une fois les frais payés.</p>
  return (
    <>
      <Cascade
        format={(n) => nombre(Math.round(n))}
        etapes={[
          { nom: 'Visites', valeur: o.visites, type: 'total' },
          { nom: 'Estimations', valeur: o.estimations, type: 'total' },
          { nom: 'Mandats', valeur: o.mandats, type: 'total' },
          { nom: 'Ventes', valeur: o.ventes, type: 'total' },
        ]}
      />
      <h3>Chaque mois, sur 11 mois de travail</h3>
      <dl className="lignes">
        <div><dt>Visites</dt><dd>{nombre(Math.ceil(o.visites / 11))}</dd></div>
        <div><dt>Estimations</dt><dd>{nombre(Math.round((o.estimations / 11) * 10) / 10)}</dd></div>
        <div><dt>Mandats signés</dt><dd>{nombre(Math.round((o.mandats / 11) * 10) / 10)}</dd></div>
      </dl>
      {o.depassePlafond && <p className="alerte"><b>Plafond dépassé.</b> Cet objectif représente {eur(o.caAnnuel)} de commissions, au-delà des {eur(MICRO.plafondCA)} de la micro-entreprise. Au régime réel, le calcul change.</p>}
    </>
  )
}

export const outilObjectif: Outil = {
  id: 'objectif-annuel',
  titre: 'Objectif annuel',
  accroche: 'Mandats, visites et ventes à faire',
  categorie: 'activite',
  cles: ['revenuVise', 'prix', 'honoraires', 'part', 'mandatsVendus', 'estimationsGagnees', 'visitesParVente', 'fraisFixes', 'fraisDossierVente', 'cotisations'],
  resultat: (d) => {
    const o = objectif(d)
    return {
      label: 'Ventes à conclure dans l’année',
      valeur: o?.ventes ?? 0,
      format: (n) => (o ? pluriel(Math.round(n), 'vente') : 'Hors d’atteinte'),
      phrase: o
        ? `Il faut signer ${pluriel(o.mandats, 'mandat')} et faire ${pluriel(o.visites, 'visite')} pour gagner ${eur(d.revenuVise)} dans l'année.`
        : 'Avec ces chiffres, une vente ne laisse aucun revenu.',
      faits: [
        { nom: 'Net par vente', valeur: eur(o?.netParVente ?? 0) },
        { nom: 'Commissions de l’année', valeur: eur(o?.caAnnuel ?? 0) },
        { nom: 'Revenu net atteint', valeur: eur(o?.netAnnuel ?? 0) },
      ],
    }
  },
  Champs: ChampsObjectif,
  Visuel: VisuelObjectif,
  sources: ['ratios', 'cotisations', 'formation', 'impotMicro', 'plafondMicro'],
  titreVisuel: 'Le chemin vers votre objectif',
  note: "Même calcul que la calculette Commission nette, moins vos frais fixes. Les ratios de départ sont des exemples, pas des statistiques de la profession : remplacez-les par les vôtres. Le choix du versement libératoire se fait dans Commission nette.",
}
