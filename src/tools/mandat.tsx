import { VALEUR_VERTE, type Menage } from '../calc/baremes'
import { estimation, impactPrix, partMenages, revenuNecessaire, soldeVente } from '../calc/projets'
import { plusValueDuDossier } from '../cession'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurCourt, nombre } from '../format'
import { Bascule, Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Cascade, Colonnes, type Etape } from '../ui/graphiques'
import { Apport, Assurance, AutresCas, ClasseDpe, Departement, OrigineDuBien, Pret, Prix, TypeBien } from './communs'
import type { Outil } from './type'

const signe = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${nombre(Math.abs(n))}\u00a0%`

/* ---------- Estimation au m² ---------- */

const ajustements = (d: Dossier) => [
  { nom: 'État', valeur: d.etat },
  { nom: 'Étage', valeur: d.typeBien === 'maison' ? 0 : d.etage },
  { nom: 'Extérieur', valeur: d.exterieur },
  { nom: 'Stationnement', valeur: d.stationnement },
  { nom: `DPE ${d.dpe}`, valeur: VALEUR_VERTE[d.typeBien][d.dpe] },
  { nom: 'Votre ajustement', valeur: d.ajustement },
]
const VENTES = [['prixA', 'surfaceA'], ['prixB', 'surfaceB'], ['prixC', 'surfaceC']] as const
const estimer = (d: Dossier) =>
  estimation(d.surface, VENTES.map(([p, s]) => ({ prix: d[p], surface: d[s] })), ajustements(d).map((a) => a.valeur))

function ChampsEstimation() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Surface du bien" valeur={d.surface} onChange={(surface) => modifier({ surface })} min={9} max={250} limite={2_000} pas={1} unite="m²" />
      <a className="bouton clair large" href="#rendez-vous">Trouver les ventes autour d'une adresse</a>
      {VENTES.map(([p, s], i) => (
        <Plus key={p} titre={`Vente comparable ${i + 1} : ${eur(d[p] / d[s])} / m²`}>
          <Curseur label={`Prix de la vente ${i + 1}`} info="ventesComparables" valeur={d[p]} onChange={(n) => modifier({ [p]: n })} min={10_000} max={1_000_000} limite={20_000_000} pas={1_000} />
          <Curseur label={`Surface de la vente ${i + 1}`} valeur={d[s]} onChange={(n) => modifier({ [s]: n })} min={9} max={250} limite={2_000} pas={1} unite="m²" />
        </Plus>
      ))}
      <TypeBien />
      <Choix label="État du bien" info="ajustements" valeur={d.etat} onChange={(etat) => modifier({ etat })} options={[[-15, 'À rénover'], [-7, 'À rafraîchir'], [0, 'Bon'], [10, 'Refait']]} />
      {d.typeBien === 'appartement' && (
        <Choix label="Étage" info="ajustements" valeur={d.etage} onChange={(etage) => modifier({ etage })} options={[[-12, 'Rez-de-chaussée'], [0, 'Courant'], [6, 'Élevé, ascenseur'], [-15, 'Élevé, escalier']]} />
      )}
      <ClasseDpe champ="dpe" label="Étiquette DPE" info="valeurVerte" />
      <Bascule label="Balcon, terrasse ou jardin" valeur={d.exterieur > 0} onChange={(v) => modifier({ exterieur: v ? 7 : 0 })} aide="+7 %, si les ventes comparables n'en ont pas" />
      <Bascule label="Garage ou stationnement" valeur={d.stationnement > 0} onChange={(v) => modifier({ stationnement: v ? 5 : 0 })} aide="+5 %, si les ventes comparables n'en ont pas" />
      <Curseur label="Votre ajustement" valeur={d.ajustement} onChange={(ajustement) => modifier({ ajustement })} min={-25} max={25} pas={1} unite="%" aide="Vue, bruit, calme, luminosité, copropriété" />
    </>
  )
}

function VisuelEstimation() {
  const { d, modifier } = useDossier()
  const r = estimer(d)
  const etapes: Etape[] = ajustements(d).filter((a) => a.valeur).map((a) => ({
    nom: `${a.nom}, ${signe(a.valeur)}`, valeur: (r.base * Math.abs(a.valeur)) / 100, type: a.valeur > 0 ? 'plus' : 'moins',
  }))
  return (
    <>
      <Cascade etapes={[
        { nom: `${nombre(d.surface)} m² à ${eur(r.median)} / m²`, valeur: r.base, type: 'total' },
        ...etapes,
        { nom: 'Estimation', valeur: r.valeur, type: 'total' },
      ]} />
      <h3>La fourchette à présenter</h3>
      <ul className="paliers">
        <li><span>Prix bas</span><b>{eur(r.bas)}</b></li>
        <li className="actif"><span>Prix médian</span><b>{eur(r.valeur)}</b></li>
        <li><span>Prix haut</span><b>{eur(r.haut)}</b></li>
      </ul>
      <button type="button" className="lien" onClick={() => modifier({ prix: Math.round(r.valeur / 1_000) * 1_000 })}>Utiliser ce prix dans les autres calculettes</button>
    </>
  )
}

export const outilEstimation: Outil = {
  id: 'estimation',
  titre: 'Estimation au m²',
  accroche: 'Une fourchette à partir de trois ventes',
  categorie: 'vendeur',
  cles: ['surface', 'prixA', 'surfaceA', 'prixB', 'surfaceB', 'prixC', 'surfaceC', 'typeBien', 'dpe', 'etat', 'etage', 'exterieur', 'stationnement', 'ajustement'],
  resultat: (d) => {
    const r = estimer(d)
    return {
      label: 'Valeur estimée',
      valeur: r.valeur,
      format: eur,
      phrase: `Trois ventes comparables situent le bien entre ${eur(r.bas)} et ${eur(r.haut)}.`,
      faits: [
        { nom: 'Prix au m² retenu', valeur: eur(r.prixM2) },
        { nom: 'Médiane des ventes', valeur: `${eur(r.median)} / m²` },
        { nom: 'Ajustements', valeur: signe(r.ajustement) },
      ],
    }
  },
  Champs: ChampsEstimation,
  Visuel: VisuelEstimation,
  sources: ['ventesComparables', 'ajustements', 'valeurVerte'],
  titreVisuel: 'Des ventes voisines à votre bien',
  note: "Le calcul part du prix au m² médian des trois ventes, supposées en bon état, à un étage courant, sans extérieur et classées D. Les ajustements s'additionnent. Choisissez des ventes récentes, proches et de surface voisine : elles comptent plus que les ajustements.",
}

/* ---------- Impact du prix affiché ---------- */

const financement = (d: Dossier) => ({ apport: d.apport, taux: d.taux, annees: d.duree, assurance: d.assurance, notaire: { dept: d.dept, neuf: false, primo: false, mobilier: 0 } })
export const impact = (d: Dossier) => impactPrix(d.prix, d.prixCompare, d.menage, financement(d))
const MENAGES: Record<Menage, string> = { tous: 'ménages', seul: 'personnes seules', couple: 'couples sans enfant', famille: 'couples avec enfants' }
const part = (n: number) => `${nombre(Math.round(n * 10) / 10)}\u00a0%`

function ChampsImpact() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix />
      <Curseur label="Prix à comparer" valeur={d.prixCompare} onChange={(prixCompare) => modifier({ prixCompare })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Choix label="Acheteurs visés" info="revenusMenages" valeur={d.menage} onChange={(menage) => modifier({ menage })} options={[['seul', 'Seuls'], ['couple', 'Couples'], ['famille', 'Familles'], ['tous', 'Tous']]} />
      <Apport />
      <Plus titre="Crédit et département"><Pret /><Assurance /><Departement /></Plus>
    </>
  )
}

const ECARTS_PRIX = [-10, -5, 0, 5, 10]

function VisuelImpact() {
  const { d, modifier } = useDossier()
  const r = impact(d)
  const prix = ECARTS_PRIX.map((e) => d.prix * (1 + e / 100))
  const parts = prix.map((p) => partMenages(revenuNecessaire(p, financement(d)) * 12, d.menage))
  return (
    <>
      <Colonnes
        donnees={prix.map((p, i) => ({ nom: eurCourt(p), valeurs: [parts[i]] }))} series={[{ nom: 'Part des ménages', couleur: 'var(--accent)' }]}
        etiquettes format={(n) => `${nombre(Math.round(n))}\u00a0%`} actif={2} onActif={(i) => modifier({ prixCompare: Math.round(prix[i]) })}
        description={prix.map((p, i) => `À ${eur(p)} : ${part(parts[i])}`).join(', ')}
      />
      <p className="aide">Part des {MENAGES[d.menage]} dont le revenu suffit, selon le prix. Touchez une colonne pour la comparer.</p>
      <h3>Revenu nécessaire<Info cle="effort" /></h3>
      <dl className="lignes">
        <div><dt>À {eur(d.prix)}</dt><dd>{eur(r.revenuA)} / mois</dd></div>
        <div><dt>À {eur(d.prixCompare)}</dt><dd>{eur(r.revenuB)} / mois</dd></div>
      </dl>
    </>
  )
}

export const outilImpact: Outil = {
  id: 'prix-affiche',
  titre: 'Impact du prix affiché',
  accroche: "Combien d'acheteurs peuvent suivre",
  categorie: 'vendeur',
  cles: ['prix', 'prixCompare', 'menage', 'apport', 'taux', 'duree', 'assurance', 'dept'],
  resultat: (d) => {
    const r = impact(d)
    const plus = r.variation >= 0
    return {
      label: plus ? 'Acheteurs possibles en plus' : 'Acheteurs possibles en moins',
      valeur: Math.abs(r.variation),
      format: (n) => `${nombre(Math.round(n))}\u00a0%`,
      phrase: d.prix === d.prixCompare
        ? 'Les deux prix sont identiques : le nombre d’acheteurs ne change pas.'
        : `À ${eur(d.prixCompare)}, ${part(r.partB)} des ${MENAGES[d.menage]} peuvent financer le bien, contre ${part(r.partA)} à ${eur(d.prix)}.`,
      faits: [
        { nom: 'Écart de prix', valeur: eur(Math.abs(d.prix - d.prixCompare)) },
        { nom: `Revenu pour ${eurCourt(d.prix)}`, valeur: `${eur(r.revenuA)} / mois` },
        { nom: `Revenu pour ${eurCourt(d.prixCompare)}`, valeur: `${eur(r.revenuB)} / mois` },
      ],
    }
  },
  Champs: ChampsImpact,
  Visuel: VisuelImpact,
  sources: ['revenusMenages', 'effort', 'tauxCredit', 'assurance', 'droits', 'emoluments'],
  titreVisuel: 'Plus le prix monte, plus la salle se vide',
  note: "Ordre de grandeur national, pas un comptage d'acheteurs sur votre secteur. L'Insee publie des revenus après impôt et avec les prestations sociales ; les banques retiennent plutôt le revenu avant impôt. Au-delà du neuvième décile, la répartition est extrapolée. Tous les foyers sont supposés avoir le même apport et aucun autre crédit. Hors garantie du prêt et frais de dossier.",
}

/* ---------- Solde après vente ---------- */

export const solde = (d: Dossier) =>
  soldeVente({
    prix: d.prix, honoraires: d.honoraires, chargeAcquereur: d.chargeAcquereur, capitalDu: d.capitalDu, tauxPret: d.tauxPret,
    exonereIndemnite: d.exonereIndemnite, autresFrais: d.autresFrais, diagnostics: d.diagnostics,
    plusValue: plusValueDuDossier(d),
  })

function ChampsSolde() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix />
      <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" />
      <Curseur label="Capital restant dû" valeur={d.capitalDu} onChange={(capitalDu) => modifier({ capitalDu })} min={0} max={800_000} limite={20_000_000} pas={1_000} aide="Il figure sur le tableau d'amortissement de la banque" />
      <Bascule label="Résidence principale" info="impotPV" aide="Aucun impôt sur la plus-value" valeur={d.residencePrincipale} onChange={(residencePrincipale) => modifier({ residencePrincipale })} />
      {!d.residencePrincipale && (
        <>
          <OrigineDuBien />
          <Curseur label="Années de détention" valeur={d.annees} onChange={(a) => modifier({ annees: Math.floor(a) })} min={0} max={35} limite={99} pas={1} unite="ans" />
          <Plus titre="Autre exonération et location meublée"><AutresCas /></Plus>
        </>
      )}
      <Plus titre="Pénalités du prêt et autres frais">
        <Curseur label="Taux du prêt en cours" info="indemnite" valeur={d.tauxPret} onChange={(tauxPret) => modifier({ tauxPret })} min={0} max={7} limite={15} pas={0.05} unite="%" />
        <Bascule label="Sans indemnité de remboursement" info="indemnite" aide="Mutation, perte d'emploi, décès, ou clause négociée" valeur={d.exonereIndemnite} onChange={(exonereIndemnite) => modifier({ exonereIndemnite })} />
        <Curseur label="Diagnostics payés par le vendeur" valeur={d.diagnostics} onChange={(diagnostics) => modifier({ diagnostics })} min={0} max={3_000} limite={100_000} pas={50} />
        <Curseur label="Mainlevée d'hypothèque et autres frais" valeur={d.autresFrais} onChange={(autresFrais) => modifier({ autresFrais })} min={0} max={10_000} limite={200_000} pas={100} />
      </Plus>
    </>
  )
}

function VisuelSolde() {
  const { d } = useDossier()
  const s = solde(d)
  const moins: Etape[] = [
    { nom: 'Honoraires', valeur: s.honoraires, type: 'moins' },
    { nom: 'Crédit à rembourser', valeur: d.capitalDu, type: 'moins' },
    { nom: 'Indemnité du prêt', valeur: s.indemnite, type: 'moins' },
    { nom: 'Impôt sur la plus-value', valeur: s.impot, type: 'moins' },
    { nom: 'Autres frais', valeur: d.autresFrais + d.diagnostics, type: 'moins' },
  ]
  return (
    <Cascade etapes={[
      { nom: 'Prix affiché', valeur: d.prix, type: 'total' },
      ...moins.filter((e) => e.valeur > 0),
      { nom: s.solde >= 0 ? 'Reste au vendeur' : 'Manque à la signature', valeur: s.solde, type: 'total' },
    ]} />
  )
}

export const outilSolde: Outil = {
  id: 'solde-vente',
  titre: 'Solde après vente',
  accroche: 'Crédit, pénalités et impôt payés',
  categorie: 'vendeur',
  cles: ['prix', 'honoraires', 'capitalDu', 'residencePrincipale', 'origine', 'exoneration', 'amortissementsDeduits', 'achat', 'fraisAcquisition', 'annees', 'tauxPret', 'exonereIndemnite', 'autresFrais', 'diagnostics'],
  resultat: (d) => {
    const s = solde(d)
    return {
      label: s.solde >= 0 ? 'Il vous reste' : 'Il vous manque',
      valeur: Math.abs(s.solde),
      format: eur,
      phrase: s.solde >= 0
        ? `Une fois tout payé, la vente à ${eur(d.prix)} vous laisse ${eur(s.solde)} pour votre prochain projet.`
        : `À ${eur(d.prix)}, la vente ne suffit pas à solder le crédit et les frais.`,
      faits: [
        { nom: 'Net vendeur', valeur: eur(s.net) },
        { nom: 'Indemnité du prêt', valeur: eur(s.indemnite) },
        { nom: 'Impôt sur la plus-value', valeur: eur(s.impot) },
      ],
    }
  },
  Champs: ChampsSolde,
  Visuel: VisuelSolde,
  sources: ['indemnite', 'impotPV', 'forfaitsPV', 'surtaxe', 'exonerations', 'repriseAmortissements'],
  titreVisuel: 'Du prix affiché à votre compte',
  note: "L'indemnité est le maximum légal : la banque peut demander moins. Les honoraires et les diagnostics sont déduits du prix pour calculer la plus-value, comme dans la calculette Plus-value.",
}
