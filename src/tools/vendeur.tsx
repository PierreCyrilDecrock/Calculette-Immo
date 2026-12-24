import { cession, estRecu, EXONERATIONS } from '../cession'
import { coutAttente, fraisNotaire, netVendeur, plusValue, prixDepuisNet } from '../calc/moteurs'
import { useDossier, type Dossier } from '../dossier'
import { eur, nombre, pourcent } from '../format'
import { Bascule, Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Cascade, Courbe, Tableau } from '../ui/graphiques'
import { AutresCas, OrigineDuBien, Prix } from './communs'
import type { Outil } from './type'

/* ---------- Net vendeur ---------- */

const vente = (d: Dossier) => netVendeur(d.prix, d.honoraires, d.chargeAcquereur)
const TAUX_COMPARES = [3, 4, 5, 6, 7]

function ChampsNet() {
  const { d, modifier } = useDossier()
  const v = vente(d)
  const changerTaux = (honoraires: number) =>
    modifier(d.sens === 'net' ? { honoraires, prix: prixDepuisNet(v.net, honoraires) } : { honoraires })
  return (
    <>
      <Choix label="Je pars" valeur={d.sens} onChange={(sens) => modifier({ sens })} options={[['prix', 'du prix affiché'], ['net', 'du net vendeur']]} />
      {d.sens === 'prix'
        ? <Prix />
        : <Curseur label="Net vendeur souhaité" valeur={v.net} onChange={(net) => modifier({ prix: prixDepuisNet(net, d.honoraires) })} min={50_000} max={1_000_000} limite={15_000_000} pas={1_000} />}
      <Curseur label="Honoraires" valeur={d.honoraires} onChange={changerTaux} min={0} max={12} limite={20} pas={0.1} unite="%" aide={`Soit ${eur(v.honoraires)} TTC, en % du prix affiché`} />
      <Choix label="Honoraires payés par" valeur={d.chargeAcquereur ? 1 : 0} onChange={(c) => modifier({ chargeAcquereur: c === 1 })} options={[[0, 'le vendeur'], [1, "l'acquéreur"]]} />
    </>
  )
}

function VisuelNet() {
  const { d } = useDossier()
  const v = vente(d)
  return (
    <>
      <Cascade etapes={[
        { nom: 'Prix affiché', valeur: d.prix, type: 'total' },
        { nom: 'Honoraires', valeur: v.honoraires, type: 'moins' },
        { nom: 'Net vendeur', valeur: v.net, type: 'total' },
      ]} />
      <h3>Net vendeur selon le taux d'honoraires</h3>
      <ul className="paliers">
        {TAUX_COMPARES.map((t) => (
          <li key={t} className={Math.abs(t - d.honoraires) < 0.05 ? 'actif' : undefined}>
            <span>{t}&nbsp;%</span><b>{eur(netVendeur(d.prix, t, false).net)}</b>
          </li>
        ))}
      </ul>
    </>
  )
}

export const outilNet: Outil = {
  id: 'net-vendeur',
  titre: 'Net vendeur',
  accroche: 'Du prix affiché au montant reçu',
  categorie: 'vendeur',
  cles: ['prix', 'honoraires', 'chargeAcquereur', 'sens'],
  resultat: (d) => {
    const v = vente(d)
    const o = { dept: d.dept, neuf: false, primo: false, mobilier: 0 }
    const economie = fraisNotaire(d.prix, o).total - fraisNotaire(v.net, o).total
    return {
      label: d.sens === 'net' ? 'Prix à afficher' : 'Net vendeur',
      valeur: d.sens === 'net' ? d.prix : v.net,
      format: eur,
      phrase: d.chargeAcquereur
        ? `L'acquéreur paie ses frais de notaire sur ${eur(v.net)}, et non sur ${eur(d.prix)}.`
        : `Pour un bien affiché à ${eur(d.prix)}, vous recevez ${eur(v.net)}.`,
      faits: [
        { nom: 'Honoraires TTC', valeur: eur(v.honoraires) },
        { nom: d.sens === 'net' ? 'Net vendeur' : 'Prix affiché', valeur: eur(d.sens === 'net' ? v.net : d.prix) },
        d.chargeAcquereur
          ? { nom: 'Taux légal à afficher', valeur: pourcent(v.pctDuNet) }
          : { nom: "Gain pour l'acheteur si honoraires à sa charge", valeur: eur(economie) },
      ],
    }
  },
  Champs: ChampsNet,
  Visuel: VisuelNet,
  sources: ['droits', 'emoluments'],
  titreVisuel: "Où va l'argent de la vente",
  note: "Avant remboursement du crédit et impôt éventuel sur la plus-value. Avec des honoraires à la charge de l'acquéreur, l'annonce doit indiquer leur pourcentage par rapport au prix hors honoraires.",
}

/* ---------- Plus-value ---------- */

const pv = (d: Dossier, annees = d.annees) =>
  plusValue(cession(d, annees))

function ChampsPV() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Bascule label="Résidence principale" aide="Exonération totale" valeur={d.residencePrincipale} onChange={(residencePrincipale) => modifier({ residencePrincipale })} />
      <Prix label="Prix de vente" />
      <OrigineDuBien />
      <Curseur label="Années de détention" valeur={d.annees} onChange={(a) => modifier({ annees: Math.floor(a) })} min={0} max={35} limite={99} pas={1} unite="ans" aide="Années complètes, depuis l'achat, le décès ou la donation, jusqu'à l'acte de vente" />
      <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" aide="Déduits du prix de vente, ils réduisent l'impôt" />
      {!d.residencePrincipale && <Plus titre="Autre exonération et location meublée"><AutresCas /></Plus>}
      <Plus titre="Frais, travaux et nombre de vendeurs">
        <Choix label="Honoraires payés par" valeur={d.chargeAcquereur ? 1 : 0} onChange={(c) => modifier({ chargeAcquereur: c === 1 })} options={[[0, 'le vendeur'], [1, "l'acquéreur"]]} />
        <Curseur label="Nombre de vendeurs" valeur={d.cedants} onChange={(c) => modifier({ cedants: Math.max(1, Math.round(c)) })} min={1} max={6} limite={20} pas={1} unite="" aide="Conjoints compris : la surtaxe et l'exonération jusqu'à 15 000 € s'apprécient pour chacun" />
        <Curseur label="Diagnostics payés par le vendeur" valeur={d.diagnostics} onChange={(diagnostics) => modifier({ diagnostics })} min={0} max={3_000} limite={100_000} pas={50} />
        {!estRecu(d) && <Choix label="Frais d'achat" info="forfaitsPV" valeur={d.acquisitionReelle ? 1 : 0} onChange={(c) => modifier({ acquisitionReelle: c === 1 })} options={[[0, 'Forfait 7,5 %'], [1, 'Montant réel']]} />}
        {!estRecu(d) && d.acquisitionReelle && <Curseur label="Frais d'achat réels" valeur={d.fraisAcquisition} onChange={(fraisAcquisition) => modifier({ fraisAcquisition })} min={0} max={100_000} limite={2_000_000} pas={500} />}
        <Choix label="Travaux" info="forfaitsPV" valeur={d.travauxReels ? 1 : 0} onChange={(c) => modifier({ travauxReels: c === 1 })} options={[[0, 'Forfait 15 %'], [1, 'Factures']]} />
        {d.travauxReels
          ? <Curseur label="Travaux sur factures" valeur={d.travauxVendeur} onChange={(travauxVendeur) => modifier({ travauxVendeur })} min={0} max={200_000} limite={10_000_000} pas={500} />
          : d.annees < 5 && <p className="aide">Le forfait de 15 % s'ouvre après 5 ans de détention : aucun montant de travaux n'est retenu.</p>}
      </Plus>
    </>
  )
}

const ANNEES = Array.from({ length: 36 }, (_, i) => i)

function VisuelPV() {
  const { d, modifier } = useDossier()
  const points = ANNEES.map((a) => pv(d, a).total)
  const r = pv(d)
  return (
    <>
      <Courbe
        points={points} repere={Math.min(35, d.annees)} nomX={(i) => `${i} an${i > 1 ? 's' : ''}`} onRepere={(annees) => modifier({ annees })}
        description={`Impôt selon la durée de détention, de ${eur(points[0])} la première année à ${eur(points[35])} après 30 ans.`}
      />
      <p className="aide">Faites glisser le doigt sur la courbe pour changer l'année de vente.</p>
      <h3>Détail de l'impôt</h3>
      <dl className="lignes">
        <div><dt>Plus-value brute</dt><dd>{eur(r.brute)}</dd></div>
        <div><dt>Impôt sur le revenu, après {nombre(r.abattements.impot)} % d'abattement<Info cle="impotPV" /></dt><dd>{eur(r.impot)}</dd></div>
        <div><dt>Prélèvements sociaux, après {nombre(r.abattements.sociaux)} % d'abattement</dt><dd>{eur(r.sociaux)}</dd></div>
        <div><dt>Surtaxe au-delà de 50 000 € par vendeur<Info cle="surtaxe" /></dt><dd>{eur(r.surtaxe)}</dd></div>
      </dl>
      <Tableau entetes={['Détention', 'Impôt total']} lignes={ANNEES.map((a) => [`${a} ans`, eur(points[a])])} />
    </>
  )
}

export const outilPV: Outil = {
  id: 'plus-value',
  titre: 'Plus-value',
  accroche: "L'impôt, et ce que change une année de plus",
  categorie: 'vendeur',
  cles: ['prix', 'achat', 'annees', 'cedants', 'residencePrincipale', 'origine', 'exoneration', 'amortissementsDeduits', 'honoraires', 'chargeAcquereur', 'diagnostics', 'acquisitionReelle', 'fraisAcquisition', 'travauxReels', 'travauxVendeur'],
  resultat: (d) => {
    const r = pv(d)
    const gain = r.total - pv(d, d.annees + 1).total
    return {
      label: 'Impôt sur la plus-value',
      valeur: r.total,
      format: eur,
      phrase: d.residencePrincipale
        ? "La vente de la résidence principale est exonérée d'impôt sur la plus-value."
        : d.exoneration !== 'aucune'
          ? `Aucun impôt avec l'exonération choisie, « ${EXONERATIONS[d.exoneration].nom} », si le notaire en confirme les conditions.`
        : r.brute <= 0
          ? 'Pas de plus-value imposable avec ces montants.'
          : r.total < 0.5
            ? "Après cette durée de détention, il n'y a plus d'impôt à payer."
            : gain > 0.5
              ? `Vendre un an plus tard réduirait l'impôt de ${eur(gain)} : à comparer au coût de l'attente.`
              : "Attendre un an de plus ne réduirait pas l'impôt.",
      faits: [
        { nom: 'Plus-value brute', valeur: eur(r.brute) },
        { nom: 'Net vendeur après impôt', valeur: eur(vente(d).net - d.diagnostics - r.total) },
        { nom: 'Part du prix de vente', valeur: pourcent((r.total / d.prix) * 100) },
      ],
    }
  },
  Champs: ChampsPV,
  Visuel: VisuelPV,
  sources: ['impotPV', 'forfaitsPV', 'surtaxe', 'exonerations', 'repriseAmortissements'],
  titreVisuel: "L'impôt fond avec les années",
  note: "Règles des particuliers résidents fiscaux : 19 % d'impôt et 17,2 % de prélèvements sociaux. Le forfait de 7,5 % ne vaut que pour un bien acheté : pour un bien reçu, seuls les frais payés comptent. Les vendeurs sont supposés à parts égales. Le notaire établit le calcul définitif.",
}

/* ---------- Coût de l'attente ---------- */

export const attente = (d: Dossier, mois = d.mois) =>
  coutAttente({ prix: d.prix, evolutionAnnuelle: d.evolution, interets: d.interets, charges: d.chargesMois, fonciere: d.fonciere }, mois)

function ChampsAttente() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Valeur du bien" />
      <Curseur label="Mois d'attente" valeur={d.mois} onChange={(m) => modifier({ mois: Math.round(m) })} min={1} max={24} pas={1} unite="mois" />
      <Curseur label="Évolution des prix sur un an" info="evolution" valeur={d.evolution} onChange={(evolution) => modifier({ evolution })} min={-10} max={5} pas={0.1} unite="%" aide="Votre hypothèse pour ce secteur : une baisse se note en négatif" />
      <Curseur label="Intérêts et assurance du crédit" valeur={d.interets} onChange={(interets) => modifier({ interets })} min={0} max={2_000} limite={20_000} pas={10} unite="€ / mois" aide="Sans le capital remboursé, qui reste acquis au vendeur" />
      <Curseur label="Charges et entretien" valeur={d.chargesMois} onChange={(chargesMois) => modifier({ chargesMois })} min={0} max={1_000} limite={10_000} pas={10} unite="€ / mois" />
      <Curseur label="Taxe foncière" valeur={d.fonciere} onChange={(fonciere) => modifier({ fonciere })} min={0} max={6_000} limite={50_000} pas={50} unite="€ / an" />
    </>
  )
}

const hypothese = (e: number) =>
  e < 0 ? `Si les prix baissent de ${nombre(-e)} % par an` : e > 0 ? `Même si les prix montent de ${nombre(e)} % par an` : 'Si les prix restent stables'

const MOIS = Array.from({ length: 25 }, (_, i) => i)

function VisuelAttente() {
  const { d, modifier } = useDossier()
  const points = MOIS.map((m) => attente(d, m).total)
  const c = attente(d)
  return (
    <>
      <Courbe
        points={points} repere={d.mois} nomX={(i) => `${i} mois`} onRepere={(m) => modifier({ mois: Math.max(1, m) })}
        description={`Coût cumulé de l'attente : ${eur(points[6])} après 6 mois, ${eur(points[12])} après un an.`}
      />
      <h3>Après {d.mois} mois</h3>
      <dl className="lignes">
        <div><dt>{c.valeur >= 0 ? 'Baisse de valeur du bien' : 'Hausse de valeur du bien'}</dt><dd>{eur(c.valeur)}</dd></div>
        <div><dt>Intérêts et assurance</dt><dd>{eur(c.credit)}</dd></div>
        <div><dt>Charges et entretien</dt><dd>{eur(c.charges)}</dd></div>
        <div><dt>Taxe foncière</dt><dd>{eur(c.fonciere)}</dd></div>
      </dl>
      <Tableau entetes={['Attente', 'Coût cumulé']} lignes={MOIS.slice(1).map((m) => [`${m} mois`, eur(points[m])])} />
    </>
  )
}

export const outilAttente: Outil = {
  id: 'cout-attente',
  titre: "Coût de l'attente",
  accroche: 'Ce que coûte chaque mois sans vendre',
  categorie: 'vendeur',
  cles: ['prix', 'mois', 'evolution', 'interets', 'chargesMois', 'fonciere'],
  resultat: (d) => {
    const c = attente(d)
    const parMois = c.total / d.mois
    return {
      label: c.total >= 0 ? `Coût de ${d.mois} mois d'attente` : `Gain sur ${d.mois} mois`,
      valeur: Math.abs(c.total),
      format: eur,
      phrase: c.total >= 0
        ? `${hypothese(d.evolution)}, une offre à ${eur(d.prix - c.total)} acceptée aujourd'hui vous laisse autant que d'attendre ${d.mois} mois.`
        : 'Avec cette hausse des prix, attendre rapporte plus que cela ne coûte.',
      faits: [
        { nom: c.total >= 0 ? 'Coût par mois' : 'Gain par mois', valeur: eur(Math.abs(parMois)) },
        { nom: c.total >= 0 ? 'Coût par jour' : 'Gain par jour', valeur: eur(Math.abs((parMois * 12) / 365)) },
        { nom: 'Dépenses, sans évolution des prix', valeur: eur(c.credit + c.charges + c.fonciere) },
      ],
    }
  },
  Champs: ChampsAttente,
  Visuel: VisuelAttente,
  sources: ['evolution'],
  titreVisuel: "L'addition, mois après mois",
  note: "L'évolution des prix est une hypothèse, pas une prévision. Le calcul suppose que le bien se vendrait à sa valeur du moment à la fin de l'attente. Pour un vendeur qui habite le logement, une partie des dépenses ne disparaît pas avec la vente : il en paiera dans le suivant.",
}

