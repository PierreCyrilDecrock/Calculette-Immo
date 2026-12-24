import { LOYERS } from '../calc/baremes'
import { fraisNotaire } from '../calc/moteurs'
import { achatMaximum, achatRevente, comparatifFiscal, courteDuree, type Regime } from '../calc/projets'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurSigne, nombre, pourcent } from '../format'
import { Bascule, Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Cascade, Courbe, type Etape } from '../ui/graphiques'
import { Assurance, Departement, Pret } from './communs'
import type { Outil } from './type'

/* ---------- Comparatif fiscal ---------- */

const NOMS: Record<Regime, string> = {
  microFoncier: 'Location nue, micro-foncier', reelFoncier: 'Location nue, au réel', microBic: 'Meublé LMNP, micro-BIC', reelBic: 'Meublé LMNP, au réel', sci: "SCI à l'impôt sur les sociétés",
}
/** Le net d'une SCI reste dans la société tant qu'il n'est pas versé aux associés. */
const nomNet = (r: Regime) => (r === 'sci' ? 'SCI, argent dans la société' : NOMS[r])
const PERIODE = 10
const enPhrase = (r: Regime) => (r === 'sci' ? NOMS[r] : NOMS[r][0].toLowerCase() + NOMS[r].slice(1))

const fiscal = (d: Dossier) => {
  const frais = fraisNotaire(d.prixLoc, { dept: d.dept, neuf: false, primo: false, mobilier: 0 }).total
  const loyers = d.loyer * (12 - d.vacance)
  const r = comparatifFiscal({
    prix: d.prixLoc, frais, travaux: d.travauxLoc, meubles: d.meubles, loyers, supplementMeuble: d.supplementMeuble,
    charges: d.chargesLoc + d.fonciereLoc + (loyers * d.gestion) / 100, comptabilite: d.comptabilite,
    emprunt: Math.max(0, d.prixLoc + frais + d.travauxLoc - d.apportLoc), taux: d.taux, annees: d.duree, assurance: d.assurance, tmi: d.tmiFoyer, distribuer: d.distribuer,
  }, PERIODE)
  const possibles = (Object.keys(NOMS) as Regime[]).flatMap((regime) => {
    const v = r[regime]
    return v ? [{ regime, ...v }] : []
  }).sort((a, b) => b.net - a.net)
  return { possibles, exclus: (Object.keys(NOMS) as Regime[]).filter((k) => !r[k]) }
}

function ChampsFiscal() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Loyer hors charges, en location nue" valeur={d.loyer} onChange={(loyer) => modifier({ loyer })} min={100} max={4_000} limite={100_000} pas={10} unite="€ / mois" />
      <Curseur label="Prix d'achat" valeur={d.prixLoc} onChange={(prixLoc) => modifier({ prixLoc })} min={20_000} max={800_000} limite={20_000_000} pas={1_000} />
      <Choix label="Tranche d'imposition" valeur={d.tmiFoyer} onChange={(tmiFoyer) => modifier({ tmiFoyer })} options={[[0, '0 %'], [11, '11 %'], [30, '30 %'], [41, '41 %'], [45, '45 %']]} />
      <Curseur label="Apport" valeur={d.apportLoc} onChange={(apportLoc) => modifier({ apportLoc })} min={0} max={300_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Travaux" valeur={d.travauxLoc} onChange={(travauxLoc) => modifier({ travauxLoc })} min={0} max={150_000} limite={5_000_000} pas={500} />
      <Plus titre="Location meublée et SCI">
        <Curseur label="Loyer en plus si meublé" valeur={d.supplementMeuble} onChange={(supplementMeuble) => modifier({ supplementMeuble })} min={0} max={40} limite={100} pas={1} unite="%" aide="C'est votre hypothèse, selon le marché local" />
        <Curseur label="Meubles" valeur={d.meubles} onChange={(meubles) => modifier({ meubles })} min={0} max={30_000} limite={500_000} pas={500} />
        <Curseur label="Comptabilité au réel" valeur={d.comptabilite} onChange={(comptabilite) => modifier({ comptabilite })} min={0} max={3_000} limite={50_000} pas={50} unite="€ / an" />
        <Bascule label="La SCI verse ses bénéfices" info="societe" aide="Sinon, l'argent reste dans la société" valeur={d.distribuer} onChange={(distribuer) => modifier({ distribuer })} />
      </Plus>
      <Plus titre="Charges et vacance">
        <Curseur label="Taxe foncière" valeur={d.fonciereLoc} onChange={(fonciereLoc) => modifier({ fonciereLoc })} min={0} max={5_000} limite={100_000} pas={50} unite="€ / an" />
        <Curseur label="Charges non récupérables" valeur={d.chargesLoc} onChange={(chargesLoc) => modifier({ chargesLoc })} min={0} max={6_000} limite={100_000} pas={50} unite="€ / an" />
        <Curseur label="Mois sans locataire" valeur={d.vacance} onChange={(vacance) => modifier({ vacance })} min={0} max={6} limite={12} pas={0.5} unite="par an" />
      </Plus>
      <Plus titre="Crédit et département"><Pret /><Assurance /><Departement /></Plus>
    </>
  )
}

function VisuelFiscal() {
  const { d } = useDossier()
  const { possibles, exclus } = fiscal(d)
  const sci = possibles.find((p) => p.regime === 'sci')!
  return (
    <>
      <p className="aide">Loyers nets de charges et d'impôt, en moyenne par an sur {PERIODE} ans, avant remboursement du crédit. Le prix des meubles est déduit.</p>
      <Cascade etapes={possibles.map((p) => ({ nom: nomNet(p.regime), valeur: p.net, type: 'total' }))} />
      <h3>Impôt moyen par an</h3>
      <dl className="lignes">
        {possibles.map((p) => (
          <div key={p.regime}><dt>{NOMS[p.regime]}<Info cle={p.regime === 'sci' ? 'societe' : p.regime.endsWith('Bic') ? 'locationMeublee' : 'locationNue'} /></dt><dd>{eur(p.impot)}</dd></div>
        ))}
      </dl>
      <h3>Ce que la SCI peut vous verser</h3>
      <dl className="lignes">
        <div><dt>Reste dans la société, après impôt</dt><dd>{eur(sci.net - sci.enPoche)}</dd></div>
        <div><dt>Versé aux associés de la SCI, net d'impôt</dt><dd>{eur(sci.enPoche)}</dd></div>
      </dl>
      <p className="aide">{d.distribuer ? 'Une société ne peut verser que ses bénéfices comptables. Les intérêts et l’amortissement peuvent les effacer, même quand il reste de l’argent.' : 'Vous avez choisi de garder les bénéfices dans la société.'}</p>
      {exclus.length > 0 && <p className="aide">Non proposé, car les loyers dépassent le plafond : {exclus.map(enPhrase).join(', ')}.</p>}
      <p className="alerte"><b>La revente change la donne.</b> En LMNP au réel, l'amortissement déduit augmente la plus-value imposable. En SCI à l'impôt sur les sociétés, elle se calcule sur la valeur comptable, sans abattement pour durée de détention.</p>
    </>
  )
}

export const outilFiscal: Outil = {
  id: 'comparatif-fiscal',
  titre: 'Comparatif fiscal',
  accroche: 'Location nue, LMNP ou SCI',
  categorie: 'investisseur',
  cles: ['loyer', 'prixLoc', 'tmiFoyer', 'apportLoc', 'travauxLoc', 'supplementMeuble', 'meubles', 'comptabilite', 'distribuer', 'fonciereLoc', 'chargesLoc', 'vacance', 'taux', 'duree', 'assurance', 'dept'],
  resultat: (d) => {
    const { possibles } = fiscal(d)
    const [premier, second] = possibles
    const dernier = possibles.at(-1)!
    return {
      label: premier.regime === 'sci' ? "Net d'impôt par an, dans la SCI" : `Net d'impôt par an, ${enPhrase(premier.regime)}`,
      valeur: premier.net,
      format: eur,
      phrase: premier.regime === 'sci'
        ? `Cet argent reste dans la société : ${eur(premier.enPoche)} par an au plus arrivent sur votre compte, après impôt.`
        : `C'est ${eur(premier.net - dernier.net)} de plus par an que le régime le moins favorable, ${enPhrase(dernier.regime)}.`,
      faits: [
        { nom: 'Impôt moyen par an', valeur: eur(premier.impot) },
        { nom: `Deuxième : ${nomNet(second.regime)}`, valeur: eur(second.net) },
        { nom: `Gain sur ${PERIODE} ans`, valeur: eur((premier.net - dernier.net) * PERIODE) },
      ],
    }
  },
  Champs: ChampsFiscal,
  Visuel: VisuelFiscal,
  sources: ['locationNue', 'locationMeublee', 'prelevementsSociaux', 'societe', 'amortissement', 'droits', 'emoluments', 'tauxCredit'],
  titreVisuel: 'Ce que chaque régime vous laisse',
  note: `Comparaison sur ${PERIODE} ans, hors revente, aux règles des revenus 2026. L'amortissement est simplifié : ${LOYERS.amortissement.terrain} % de terrain, immeuble sur ${LOYERS.amortissement.immeuble} ans, travaux sur ${LOYERS.amortissement.travaux} ans, meubles sur ${LOYERS.amortissement.meubles} ans. Les travaux sont supposés déductibles. Le prix des meubles est réparti sur la période. Une SCI à l'impôt sur le revenu suit les règles de la location nue. Les dispositifs d'aide au bailleur, comme le statut Jeanbrun, ne sont pas comptés. À confirmer avec un expert-comptable.`,
}

/* ---------- Courte durée ---------- */

const courte = (d: Dossier, occupation = d.occupation) =>
  courteDuree({
    nuitee: d.nuitee, occupation, sejour: d.sejour, menage: d.menageSejour, commission: d.commissionPlateforme, charges: d.chargesCourte,
    conciergerie: d.conciergerie, residencePrincipale: d.residencePrincipaleLouee, loyer: d.loyer, vacance: d.vacance,
  })
const TAUX_OCCUPATION = Array.from({ length: 101 }, (_, i) => i)

function ChampsCourte() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Prix de la nuit" valeur={d.nuitee} onChange={(nuitee) => modifier({ nuitee })} min={20} max={400} limite={10_000} pas={5} />
      <Curseur label="Taux d'occupation" valeur={d.occupation} onChange={(o) => modifier({ occupation: Math.round(o) })} min={0} max={100} pas={1} unite="%" aide={`${nombre(Math.round(courte(d).nuits))} nuits louées par an`} />
      <Curseur label="Loyer classique hors charges" valeur={d.loyer} onChange={(loyer) => modifier({ loyer })} min={100} max={4_000} limite={100_000} pas={10} unite="€ / mois" />
      <Bascule label="C'est votre résidence principale" info="nuitsMax" aide="120 nuits par an au maximum" valeur={d.residencePrincipaleLouee} onChange={(residencePrincipaleLouee) => modifier({ residencePrincipaleLouee })} />
      <Plus titre="Frais de la courte durée">
        <Curseur label="Commission de la plateforme" info="commissionPlateforme" valeur={d.commissionPlateforme} onChange={(commissionPlateforme) => modifier({ commissionPlateforme })} min={0} max={25} limite={40} pas={0.1} unite="%" />
        <Curseur label="Conciergerie" valeur={d.conciergerie} onChange={(conciergerie) => modifier({ conciergerie })} min={0} max={30} limite={50} pas={1} unite="%" />
        <Curseur label="Durée moyenne d'un séjour" valeur={d.sejour} onChange={(sejour) => modifier({ sejour })} min={1} max={14} limite={90} pas={0.5} unite="nuits" />
        <Curseur label="Ménage par séjour" valeur={d.menageSejour} onChange={(menageSejour) => modifier({ menageSejour })} min={0} max={150} limite={2_000} pas={5} />
        <Curseur label="Énergie, internet, linge" valeur={d.chargesCourte} onChange={(chargesCourte) => modifier({ chargesCourte })} min={0} max={800} limite={20_000} pas={10} unite="€ / mois" aide="Payés par le locataire en location classique" />
      </Plus>
      <Plus titre="Location classique">
        <Curseur label="Mois sans locataire" valeur={d.vacance} onChange={(vacance) => modifier({ vacance })} min={0} max={6} limite={12} pas={0.5} unite="par an" />
      </Plus>
    </>
  )
}

function VisuelCourte() {
  const { d, modifier } = useDossier()
  const points = TAUX_OCCUPATION.map((o) => courte(d, o).ecartMois)
  const r = courte(d)
  return (
    <>
      <Courbe
        points={points} repere={Math.round(d.occupation)} nomX={(i) => `${i}\u00a0%`} onRepere={(occupation) => modifier({ occupation })}
        description={`Écart mensuel avec la location classique : ${eurSigne(points[30])} à 30 % d'occupation, ${eurSigne(points[60])} à 60 %.`}
      />
      <p className="aide">Écart par mois avec la location classique, selon le taux d'occupation. Au-dessus de zéro, la courte durée gagne.</p>
      <h3>Sur un an</h3>
      <Cascade etapes={([
        { nom: `${nombre(Math.round(r.nuits))} nuits à ${eur(d.nuitee)}`, valeur: r.recettes, type: 'total' },
        { nom: 'Plateforme et conciergerie', valeur: r.commission, type: 'moins' },
        { nom: 'Ménage', valeur: r.menage, type: 'moins' },
        { nom: 'Énergie, internet, linge', valeur: d.chargesCourte * 12, type: 'moins' },
        { nom: 'Reste en courte durée', valeur: r.net, type: 'total' },
        { nom: 'Reste en location classique', valeur: r.classique, type: 'total' },
      ] satisfies Etape[])} />
    </>
  )
}

export const outilCourte: Outil = {
  id: 'courte-duree',
  titre: 'Courte durée ou classique',
  accroche: "Le revenu selon le taux d'occupation",
  categorie: 'investisseur',
  cles: ['nuitee', 'occupation', 'loyer', 'residencePrincipaleLouee', 'commissionPlateforme', 'conciergerie', 'sejour', 'menageSejour', 'chargesCourte', 'vacance'],
  resultat: (d) => {
    const r = courte(d)
    return {
      label: r.ecartMois >= 0 ? 'En courte durée, en plus chaque mois' : 'En courte durée, en moins chaque mois',
      valeur: Math.abs(r.ecartMois),
      format: eur,
      phrase: r.occupationSeuil === null
        ? "Avec ces chiffres, aucun taux d'occupation ne rattrape la location classique."
        : `La courte durée passe devant à partir de ${nombre(Math.ceil(r.occupationSeuil))} % d'occupation, soit ${nombre(Math.ceil(r.occupationSeuil * 3.65))} nuits par an.`,
      faits: [
        { nom: 'Courte durée, par mois', valeur: eur(r.net / 12) },
        { nom: 'Location classique, par mois', valeur: eur(r.classique / 12) },
        { nom: 'Nuits louées', valeur: nombre(Math.round(r.nuits)) },
      ],
    }
  },
  Champs: ChampsCourte,
  Visuel: VisuelCourte,
  sources: ['nuitsMax', 'tourismeFiscal', 'commissionPlateforme'],
  titreVisuel: "Le point d'équilibre",
  note: "Avant impôt, crédit, taxe foncière et charges de copropriété, communs aux deux formules. Vérifiez aussi le règlement de copropriété et les règles de la commune : enregistrement, changement d'usage, plafond de nuits parfois abaissé à 90.",
}

/* ---------- Achat-revente ---------- */

const operation = (d: Dossier) => ({
  achat: d.achatAR, dept: d.dept, marchand: d.marchand, tvaRevente: d.tvaRevente, travauxHT: d.travauxAR, tvaTravaux: d.tvaTravaux, revente: d.reventeAR,
  honoraires: d.honorairesAR, mois: d.moisAR, apport: d.apportAR, taux: d.tauxAR, chargesMois: d.chargesAR,
})

function ChampsRevente() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Prix d'achat" valeur={d.achatAR} onChange={(achatAR) => modifier({ achatAR })} min={10_000} max={800_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Travaux, hors taxes" valeur={d.travauxAR} onChange={(travauxAR) => modifier({ travauxAR })} min={0} max={300_000} limite={10_000_000} pas={500} />
      <Curseur label="Prix de revente" valeur={d.reventeAR} onChange={(reventeAR) => modifier({ reventeAR })} min={20_000} max={1_200_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Marge visée" valeur={d.margeCible} onChange={(margeCible) => modifier({ margeCible })} min={0} max={30} limite={60} pas={1} unite="%" aide="En pourcentage du prix de revente" />
      <Choix label="Vous achetez en tant que" info="marchand" valeur={d.marchand ? 1 : 0} onChange={(c) => modifier({ marchand: c === 1 })} options={[[1, 'Marchand de biens'], [0, 'Particulier']]} />
      {d.marchand && <Choix label="TVA à la revente" info="tvaMarge" valeur={d.tvaRevente} onChange={(tvaRevente) => modifier({ tvaRevente })} options={[['exoneree', 'Aucune'], ['marge', 'Sur la marge'], ['totale', 'Sur le prix']]} />}
      <Plus titre="Durée et financement">
        <Curseur label="Durée du projet" valeur={d.moisAR} onChange={(m) => modifier({ moisAR: Math.round(m) })} min={1} max={36} limite={60} pas={1} unite="mois" />
        <Curseur label="Apport" valeur={d.apportAR} onChange={(apportAR) => modifier({ apportAR })} min={0} max={500_000} limite={20_000_000} pas={1_000} />
        <Curseur label="Taux du financement" valeur={d.tauxAR} onChange={(tauxAR) => modifier({ tauxAR })} min={0} max={12} limite={20} pas={0.1} unite="%" aide="C'est un exemple : utilisez le taux proposé par la banque" />
      </Plus>
      <Plus titre="Autres frais">
        <Choix label="TVA sur les travaux" info="tvaTravaux" valeur={d.tvaTravaux} onChange={(tvaTravaux) => modifier({ tvaTravaux })} options={[[5.5, '5,5 %'], [10, '10 %'], [20, '20 %']]} />
        <Curseur label="Honoraires de revente" valeur={d.honorairesAR} onChange={(honorairesAR) => modifier({ honorairesAR })} min={0} max={12} limite={20} pas={0.1} unite="%" />
        <Curseur label="Charges pendant le projet" valeur={d.chargesAR} onChange={(chargesAR) => modifier({ chargesAR })} min={0} max={1_500} limite={50_000} pas={10} unite="€ / mois" aide="Taxe foncière, assurance, énergie, copropriété" />
        <Departement />
      </Plus>
    </>
  )
}

function VisuelRevente() {
  const { d } = useDossier()
  const r = achatRevente(operation(d))
  const moins: Etape[] = [
    { nom: 'Achat', valeur: d.achatAR, type: 'moins' },
    { nom: 'Frais de notaire', valeur: r.notaire, type: 'moins' },
    { nom: 'Travaux', valeur: r.travaux, type: 'moins' },
    { nom: 'Honoraires de revente', valeur: r.honoraires, type: 'moins' },
    { nom: 'Intérêts et charges', valeur: r.interets + r.portage, type: 'moins' },
    { nom: 'TVA', valeur: r.tva, type: 'moins' },
    { nom: 'Impôt sur la plus-value', valeur: r.impot, type: 'moins' },
  ]
  return (
    <Cascade etapes={[
      { nom: 'Prix de revente', valeur: d.reventeAR, type: 'total' },
      ...moins.filter((e) => e.valeur > 0),
      { nom: r.marge >= 0 ? 'Marge' : 'Perte', valeur: r.marge, type: 'total' },
    ]} />
  )
}

export const outilRevente: Outil = {
  id: 'achat-revente',
  titre: 'Achat-revente',
  accroche: "La marge et le prix d'achat maximum",
  categorie: 'investisseur',
  cles: ['achatAR', 'travauxAR', 'reventeAR', 'margeCible', 'marchand', 'tvaRevente', 'moisAR', 'apportAR', 'tauxAR', 'tvaTravaux', 'honorairesAR', 'chargesAR', 'dept'],
  resultat: (d) => {
    const r = achatRevente(operation(d))
    const max = achatMaximum(operation(d), d.margeCible)
    return {
      label: r.marge >= 0 ? 'Marge du projet' : 'Perte du projet',
      valeur: Math.abs(r.marge),
      format: eur,
      phrase: max < 1
        ? `Même gratuit, ce bien ne laisserait pas ${nombre(d.margeCible)} % de marge.`
        : `Pour garder ${nombre(d.margeCible)} % de marge, n'achetez pas au-delà de ${eur(max)}.`,
      faits: [
        { nom: 'Marge sur le prix de revente', valeur: pourcent(r.margePct) },
        { nom: "Prix d'achat maximum", valeur: eur(max) },
        { nom: "Écart avec votre prix d'achat", valeur: eurSigne(max - d.achatAR) },
      ],
    }
  },
  Champs: ChampsRevente,
  Visuel: VisuelRevente,
  sources: ['marchand', 'tvaMarge', 'tvaTravaux', 'droits', 'emoluments', 'impotPV'],
  titreVisuel: 'Du prix de revente à la marge',
  note: "Pour un marchand de biens, la marge s'entend avant impôt sur les bénéfices et cotisations. Pour un particulier, l'impôt sur la plus-value est déduit, en supposant des travaux réalisés par des entreprises et déductibles ; des reventes répétées peuvent être requalifiées en activité professionnelle. Le régime de TVA est à valider avec le notaire.",
}
