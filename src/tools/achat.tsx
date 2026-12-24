import { DPE, HCSF, LOCATION_INTERDITE, RENOVATION, type Dpe, type Zone } from '../calc/baremes'
import { banque } from '../budget'
import { fraisNotaire, mensualite, tauxEffort } from '../calc/moteurs'
import { acheterOuLouer, budgetSelonTaux, pretRelais, pretTauxZero, travauxDpe } from '../calc/projets'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurSigne, nombre, pluriel, pourcent } from '../format'
import { Bascule, Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Anneau, Cascade, Colonnes, Courbe, Jauge, Legende, Tableau, type Etape } from '../ui/graphiques'
import { Apport, Assurance, ClasseDpe, Departement, Foyer, FraisBancaires, NeufPrimo, Pret, Prix, TypeBien } from './communs'
import type { Outil } from './type'

const notaire = (d: Dossier) => ({ dept: d.dept, neuf: d.neuf, primo: d.primo, mobilier: 0 })

/* ---------- Acheter ou louer ---------- */

const HORIZON = 30
const comparer = (d: Dossier) =>
  acheterOuLouer({
    prix: d.prix, notaire: notaire(d), apport: d.apport, taux: d.taux, annees: d.duree, assurance: d.assurance, loyer: d.loyerActuel,
    evolutionPrix: d.evolutionPrix, evolutionLoyer: d.evolutionLoyer, placement: d.placement, charges: d.chargesProprio, evolutionCharges: d.evolutionCharges, ...banque(d), fraisRevente: d.fraisRevente,
  }, HORIZON)

function ChampsLouer() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Prix du bien" />
      <Curseur label="Loyer pour un bien équivalent" valeur={d.loyerActuel} onChange={(loyerActuel) => modifier({ loyerActuel })} min={200} max={4_000} limite={100_000} pas={10} unite="€ / mois" />
      <Apport />
      <Pret />
      <Plus titre="Évolutions et épargne">
        <Curseur label="Évolution des prix" info="evolutionLongue" valeur={d.evolutionPrix} onChange={(evolutionPrix) => modifier({ evolutionPrix })} min={-3} max={5} limite={15} pas={0.1} unite="% / an" />
        <Curseur label="Évolution des loyers" info="irl" valeur={d.evolutionLoyer} onChange={(evolutionLoyer) => modifier({ evolutionLoyer })} min={0} max={4} limite={10} pas={0.1} unite="% / an" />
        <Curseur label="Évolution des charges" valeur={d.evolutionCharges} onChange={(evolutionCharges) => modifier({ evolutionCharges })} min={0} max={5} limite={10} pas={0.1} unite="% / an" aide="Taxe foncière, copropriété, entretien : c'est votre hypothèse" />
        <Curseur label="Rendement de l'épargne" info="placement" valeur={d.placement} onChange={(placement) => modifier({ placement })} min={0} max={8} limite={15} pas={0.1} unite="% / an" aide="Net d'impôt, si vous restez locataire" />
      </Plus>
      <Plus titre="Frais du propriétaire">
        <Curseur label="Taxe foncière, copropriété, entretien" valeur={d.chargesProprio} onChange={(chargesProprio) => modifier({ chargesProprio })} min={0} max={10_000} limite={200_000} pas={50} unite="€ / an" />
        <Curseur label="Frais de revente" valeur={d.fraisRevente} onChange={(fraisRevente) => modifier({ fraisRevente })} min={0} max={10} limite={20} pas={0.5} unite="%" />
        <FraisBancaires /><Assurance /><Departement /><NeufPrimo />
      </Plus>
    </>
  )
}

const anneeTexte = (n: number) => (n > HORIZON + 0.5 ? `Plus de ${HORIZON}\u00a0ans` : pluriel(Math.round(n), 'an'))

function VisuelLouer() {
  const { d } = useDossier()
  const r = comparer(d)
  return (
    <>
      <Courbe
        points={r.ecarts} repere={r.annee ?? HORIZON} nomX={(i) => (i ? pluriel(i, 'an') : 'Achat')}
        description={`Avance du propriétaire sur le locataire : ${eur(r.ecarts[5])} après 5 ans, ${eur(r.ecarts[15])} après 15 ans, ${eur(r.ecarts[HORIZON])} après ${HORIZON} ans.`}
      />
      <p className="aide">Avance du propriétaire sur le locataire en cas de revente. Sous zéro, louer reste gagnant. Glissez le doigt pour lire chaque année.</p>
      <Tableau entetes={['Revente après', 'Avance du propriétaire']} lignes={r.ecarts.slice(1).map((v, i) => [pluriel(i + 1, 'an'), eurSigne(v)])} />
    </>
  )
}

export const outilLouer: Outil = {
  id: 'acheter-louer',
  titre: 'Acheter ou louer',
  accroche: "L'année où l'achat devient gagnant",
  categorie: 'acheteur',
  cles: ['prix', 'loyerActuel', 'apport', 'taux', 'duree', 'evolutionPrix', 'evolutionLoyer', 'placement', 'chargesProprio', 'evolutionCharges', 'fraisRevente', 'garantie', 'fraisDossier', 'assurance', 'dept', 'neuf', 'primo'],
  resultat: (d) => {
    const r = comparer(d)
    return {
      label: "L'achat devient gagnant après",
      valeur: r.annee ?? HORIZON + 1,
      format: anneeTexte,
      phrase: r.annee
        ? `En revendant après ${pluriel(r.annee, 'an')}, vous êtes au moins aussi riche qu'en restant locataire.`
        : `Avec ces chiffres, rester locataire et placer la différence reste plus intéressant pendant ${HORIZON} ans.`,
      faits: [
        { nom: "Mensualité de l'achat", valeur: eur(r.mensualite) },
        { nom: 'Avance après 10 ans', valeur: eurSigne(r.ecarts[10]) },
        { nom: 'Avance après 20 ans', valeur: eurSigne(r.ecarts[20]) },
      ],
    }
  },
  Champs: ChampsLouer,
  Visuel: VisuelLouer,
  sources: ['evolutionLongue', 'irl', 'placement', 'tauxCredit', 'assurance', 'garantie', 'droits', 'emoluments'],
  titreVisuel: "Le moment où l'achat passe devant",
  note: "Le locataire place son apport, puis chaque mois l'écart entre les dépenses du propriétaire et son loyer. Le propriétaire revend, rembourse son crédit et garde le reste. Le résultat dépend beaucoup des évolutions choisies : essayez plusieurs hypothèses.",
}

/* ---------- Prêt à taux zéro ---------- */

const coutPTZ = (d: Dossier) => d.prixPTZ + (d.logementPTZ === 'ancien' ? d.travauxPTZ : 0)
const ptz = (d: Dossier) => {
  const frais = fraisNotaire(d.prixPTZ, { dept: d.dept, neuf: d.logementPTZ !== 'ancien', primo: true, mobilier: 0 }).total
  const total = coutPTZ(d) + frais
  const apport = Math.min(d.apport, total)
  const aEmprunter = total - apport
  return {
    ...pretTauxZero({ revenuFiscal: d.revenuFiscal, personnes: d.personnes, zone: d.zone, logement: d.logementPTZ, prix: d.prixPTZ, travaux: d.travauxPTZ, aEmprunter }),
    apport, aEmprunter,
  }
}

function ChampsPTZ() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Prix du logement" valeur={d.prixPTZ} onChange={(prixPTZ) => modifier({ prixPTZ })} min={50_000} max={600_000} limite={5_000_000} pas={1_000} aide="Honoraires compris, hors frais de notaire" />
      <Choix label="Logement" info="ptzMontant" valeur={d.logementPTZ} onChange={(logementPTZ) => modifier({ logementPTZ })} options={[['collectif', 'Appartement neuf'], ['maison', 'Maison neuve'], ['ancien', 'Ancien, travaux']]} />
      {d.logementPTZ === 'ancien' && <Curseur label="Travaux" valeur={d.travauxPTZ} onChange={(travauxPTZ) => modifier({ travauxPTZ })} min={0} max={200_000} limite={5_000_000} pas={500} aide={`${pourcent((d.travauxPTZ / coutPTZ(d)) * 100)} du coût total, 25 % au minimum`} />}
      <Choix label="Zone du logement" info="ptzZone" valeur={d.zone} onChange={(zone: Zone) => modifier({ zone })} options={[['A', 'A et A bis'], ['B1', 'B1'], ['B2', 'B2'], ['C', 'C']]} />
      <Foyer />
      <Apport />
      <Plus titre="Prêt principal et département"><Pret /><Assurance /><Departement /></Plus>
    </>
  )
}

const REFUS = {
  zone: "Dans l'ancien, le prêt à taux zéro est réservé aux zones B2 et C.",
  travaux: "Dans l'ancien, les travaux doivent représenter au moins 25 % du coût total.",
  revenus: 'Les revenus retenus dépassent le plafond de la zone pour ce foyer.',
}

function VisuelPTZ() {
  const { d } = useDossier()
  const r = ptz(d)
  return (
    <>
      <Anneau
        centre={eur(r.montant)} sousCentre="sans intérêts"
        parts={[
          { nom: 'Prêt à taux zéro', valeur: r.montant, couleur: 'var(--s1)', info: <Info cle="ptzMontant" /> },
          { nom: 'Prêt principal', valeur: r.aEmprunter - r.montant, couleur: 'var(--s2)' },
          { nom: 'Apport', valeur: r.apport, couleur: 'var(--s3)' },
        ]}
      />
      {r.refus && <p className="alerte"><b>Pas de prêt à taux zéro.</b> {REFUS[r.refus]}</p>}
      <h3>Comment il se calcule</h3>
      <dl className="lignes">
        <div><dt>Plafond de revenus du foyer<Info cle="ptzRevenus" /></dt><dd>{eur(r.plafondRessources)}</dd></div>
        <div><dt>Revenus retenus</dt><dd>{eur(r.revenuRetenu)}</dd></div>
        <div><dt>Coût retenu, plafonné</dt><dd>{eur(Math.min(r.cout, r.plafondCout))}</dd></div>
        <div><dt>Part financée, tranche {r.tranche}</dt><dd>{r.quotite}&nbsp;%</dd></div>
        {r.limite && !r.refus && <div><dt>Réduit pour ne pas dépasser la part des autres prêts</dt><dd>{eur(r.montant)}</dd></div>}
      </dl>
    </>
  )
}

export const outilPTZ: Outil = {
  id: 'pret-taux-zero',
  titre: 'Prêt à taux zéro',
  accroche: 'Éligibilité et montant du PTZ',
  categorie: 'acheteur',
  cles: ['prixPTZ', 'logementPTZ', 'travauxPTZ', 'zone', 'revenuFiscal', 'personnes', 'apport', 'taux', 'duree', 'assurance', 'dept'],
  resultat: (d) => {
    const r = ptz(d)
    const remboursement = r.montant / ((r.duree - r.differe) * 12)
    const economie = mensualite(r.montant, d.taux, r.duree, 0).interets
    return {
      label: 'Prêt à taux zéro possible',
      valeur: r.montant,
      format: eur,
      phrase: r.refus ? REFUS[r.refus]
        : r.montant <= 0 ? "L'apport couvre déjà tout l'achat : il n'y a rien à emprunter."
        : r.differe ? `Vous ne remboursez rien pendant ${r.differe} ans, puis ${eur(remboursement)} par mois pendant ${r.duree - r.differe} ans.`
        : `Vous remboursez ${eur(remboursement)} par mois pendant ${r.duree} ans, sans intérêts.`,
      faits: [
        { nom: 'Plafond de revenus', valeur: eur(r.plafondRessources) },
        { nom: 'Tranche de revenus', valeur: r.refus ? 'Non éligible' : `${r.tranche} sur 4` },
        { nom: `Intérêts évités, à ${pourcent(d.taux)}`, valeur: eur(economie) },
      ],
    }
  },
  Champs: ChampsPTZ,
  Visuel: VisuelPTZ,
  sources: ['ptzMontant', 'ptzRevenus', 'ptzZone', 'ptzAncien', 'tauxCredit', 'droits', 'emoluments'],
  titreVisuel: "Le financement de l'achat",
  note: `Réservé à l'achat de la résidence principale par des personnes qui n'en étaient pas propriétaires depuis 2 ans. Barème des offres émises jusqu'au 31 décembre 2027. Dans l'ancien, les travaux doivent aussi atteindre un niveau de performance énergétique : la classe D en général. Revenus retenus : le plus élevé entre le revenu fiscal d'il y a deux ans et le neuvième du coût. Les intérêts évités comparent avec un prêt amortissable de même durée totale.`,
}

/* ---------- Variation de taux ---------- */

const PAS_TAUX = 0.05
const ETENDUE = 2
const ECARTS = Array.from({ length: 2 * ETENDUE / PAS_TAUX + 1 }, (_, i) => Math.round((i * PAS_TAUX - ETENDUE) * 100) / 100)
const selonTaux = (d: Dossier, ecart: number) =>
  budgetSelonTaux({ ...banque(d), revenus: d.revenus, credits: d.credits, apport: d.apport, taux: Math.max(0, d.taux + ecart), annees: d.duree, assurance: d.assurance, notaire: notaire(d) })
const ecartTexte = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${nombre(Math.abs(n))} point${Math.abs(n) >= 2 ? 's' : ''}`

function ChampsTaux() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Variation du taux" valeur={d.ecartTaux} onChange={(ecartTaux) => modifier({ ecartTaux })} min={-ETENDUE} max={ETENDUE} pas={PAS_TAUX} unite="point" aide={`Le taux passerait de ${pourcent(d.taux)} à ${pourcent(Math.max(0, d.taux + d.ecartTaux))}`} />
      <Curseur label="Revenus nets du foyer" valeur={d.revenus} onChange={(revenus) => modifier({ revenus })} min={1_000} max={15_000} limite={200_000} pas={50} unite="€ / mois" />
      <Curseur label="Crédits en cours" valeur={d.credits} onChange={(credits) => modifier({ credits })} min={0} max={3_000} limite={100_000} pas={10} unite="€ / mois" />
      <Apport />
      <Pret />
      <Plus titre="Assurance, frais bancaires et lieu d'achat"><Assurance /><FraisBancaires /><Departement /><NeufPrimo /></Plus>
    </>
  )
}

function VisuelTaux() {
  const { d, modifier } = useDossier()
  const points = ECARTS.map((e) => selonTaux(d, e).prix)
  const rang = Math.round((d.ecartTaux + ETENDUE) / PAS_TAUX)
  return (
    <>
      <Courbe
        points={points} repere={rang} nomX={(i) => pourcent(Math.max(0, d.taux + ECARTS[i]))} onRepere={(i) => modifier({ ecartTaux: ECARTS[i] })}
        description={`Budget d'achat selon le taux : ${eur(points[0])} au plus bas, ${eur(points.at(-1)!)} au plus haut.`}
      />
      <p className="aide">Prix maximum selon le taux du crédit. Faites glisser le doigt sur la courbe.</p>
      <h3>Budget selon la variation</h3>
      <ul className="paliers">
        {[-1, -0.5, 0, 0.5, 1].map((e) => <li key={e} className={Math.abs(e - d.ecartTaux) < 0.01 ? 'actif' : undefined}><span>{e ? ecartTexte(e) : "Taux d'aujourd'hui"}</span><b>{eur(selonTaux(d, e).prix)}</b></li>)}
      </ul>
    </>
  )
}

export const outilTaux: Outil = {
  id: 'variation-taux',
  titre: 'Variation de taux',
  accroche: 'Ce que change un demi-point sur le budget',
  categorie: 'acheteur',
  cles: ['ecartTaux', 'revenus', 'credits', 'apport', 'taux', 'duree', 'assurance', 'garantie', 'fraisDossier', 'dept', 'neuf', 'primo'],
  resultat: (d) => {
    const avant = selonTaux(d, 0)
    const apres = selonTaux(d, d.ecartTaux)
    const ecart = apres.prix - avant.prix
    const mois = (t: number) => mensualite(avant.capital, Math.max(0, t), d.duree, d.assurance).total
    return {
      label: ecart > 0 ? "Budget d'achat en plus" : "Budget d'achat en moins",
      valeur: Math.abs(ecart),
      format: eur,
      phrase: Math.abs(ecart) < 1
        ? 'Sans variation du taux, le budget ne bouge pas.'
        : `Avec ${ecartTexte(d.ecartTaux)}, le prix maximum passe de ${eur(avant.prix)} à ${eur(apres.prix)}.`,
      faits: [
        { nom: 'En pourcentage du budget', valeur: avant.prix > 0 ? pourcent((ecart / avant.prix) * 100) : pourcent(0) },
        { nom: 'Même emprunt, par mois', valeur: eurSigne(mois(d.taux + d.ecartTaux) - mois(d.taux)) },
        { nom: 'Emprunt possible', valeur: eur(apres.capital) },
      ],
    }
  },
  Champs: ChampsTaux,
  Visuel: VisuelTaux,
  sources: ['effort', 'tauxCredit', 'assurance', 'garantie', 'droits', 'emoluments'],
  titreVisuel: 'Le budget suit le taux',
  note: `Budget calculé à ${HCSF.effortMax} % d'effort, assurance comprise, avec les frais de notaire, de garantie et de dossier dans l'enveloppe. La variation est une hypothèse, pas une prévision.`,
}

/* ---------- Prêt relais ---------- */

const relais = (d: Dossier) =>
  pretRelais({
    valeur: d.prixActuel, honoraires: d.honoraires, capitalDu: d.capitalDu, mensualiteActuelle: d.capitalDu > 0 ? d.mensualiteActuelle : 0, quotite: d.quotiteRelais,
    tauxRelais: d.tauxRelais, mois: d.moisRelais, franchiseTotale: d.franchiseTotale, prixNouveau: d.prixNouveau, notaire: notaire(d),
    apport: d.apport, taux: d.taux, annees: d.duree, assurance: d.assurance,
  })

function ChampsRelais() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Prix de vente du bien actuel" valeur={d.prixActuel} onChange={(prixActuel) => modifier({ prixActuel })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Capital restant dû" valeur={d.capitalDu} onChange={(capitalDu) => modifier({ capitalDu })} min={0} max={800_000} limite={20_000_000} pas={1_000} />
      {d.capitalDu > 0 && <Curseur label="Mensualité actuelle" valeur={d.mensualiteActuelle} onChange={(mensualiteActuelle) => modifier({ mensualiteActuelle })} min={0} max={4_000} limite={100_000} pas={10} unite="€ / mois" />}
      <Curseur label="Prix du nouveau bien" valeur={d.prixNouveau} onChange={(prixNouveau) => modifier({ prixNouveau })} min={50_000} max={1_200_000} limite={20_000_000} pas={1_000} />
      <Apport />
      <Curseur label="Part avancée par la banque" info="relais" valeur={d.quotiteRelais} onChange={(quotiteRelais) => modifier({ quotiteRelais })} min={50} max={80} pas={1} unite="%" />
      <Choix label="Intérêts du relais" info="relais" valeur={d.franchiseTotale ? 1 : 0} onChange={(c) => modifier({ franchiseTotale: c === 1 })} options={[[0, 'Payés chaque mois'], [1, 'Payés à la vente']]} />
      <Plus titre="Taux et durées">
        <Curseur label="Durée du relais" valeur={d.moisRelais} onChange={(m) => modifier({ moisRelais: Math.round(m) })} min={1} max={24} pas={1} unite="mois" />
        <Curseur label="Taux du relais" info="tauxRelais" valeur={d.tauxRelais} onChange={(tauxRelais) => modifier({ tauxRelais })} min={0} max={8} limite={15} pas={0.05} unite="%" />
        <Pret /><Assurance />
      </Plus>
      <Plus titre="Revenus, honoraires et département">
        <Curseur label="Revenus nets du foyer" valeur={d.revenus} onChange={(revenus) => modifier({ revenus })} min={1_000} max={15_000} limite={200_000} pas={50} unite="€ / mois" />
        <Curseur label="Autres crédits en cours" valeur={d.credits} onChange={(credits) => modifier({ credits })} min={0} max={3_000} limite={100_000} pas={10} unite="€ / mois" aide="Sans la mensualité du bien à vendre" />
        <Curseur label="Honoraires de vente" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" />
        <Departement /><NeufPrimo />
      </Plus>
    </>
  )
}

const SERIES_RELAIS = [
  { nom: 'Nouveau prêt', couleur: 'var(--s1)' },
  { nom: 'Prêt relais', couleur: 'var(--s2)' },
  { nom: 'Prêt actuel', couleur: 'var(--s3)' },
]

function VisuelRelais() {
  const { d } = useDossier()
  const r = relais(d)
  const effort = tauxEffort(r.transition, d.credits, d.revenus)
  return (
    <>
      <Legende series={SERIES_RELAIS} />
      <Colonnes
        donnees={[
          { nom: 'Pendant la transition', valeurs: [r.nouveauMois, r.relaisMois, r.transition - r.nouveauMois - r.relaisMois] },
          { nom: 'Après la vente', valeurs: [r.nouveauMois, 0, 0] },
        ]}
        series={SERIES_RELAIS} etiquettes
        description={`${eur(r.transition)} par mois pendant la transition, ${eur(r.nouveauMois)} après la vente.`}
      />
      <Jauge nom="Effort pendant la transition, autres crédits compris" valeur={effort} limite={HCSF.effortMax} max={Math.max(60, Math.min(100, effort))} texte={pourcent(effort)} info={<Info cle="effort" />} />
      <h3>Le montage</h3>
      <dl className="lignes">
        <div><dt>Nouveau bien et frais de notaire</dt><dd>{eur(r.cout)}</dd></div>
        <div><dt>Prêt relais</dt><dd>{eur(r.relais)}</dd></div>
        <div><dt>Nouveau prêt</dt><dd>{eur(r.nouveauPret)}</dd></div>
        <div><dt>Prix de vente minimum pour tout rembourser</dt><dd>{eur(r.prixPlancher)}</dd></div>
      </dl>
      {r.resteApresVente < 0 && <p className="alerte"><b>Attention.</b> À {eur(d.prixActuel)}, la vente ne rembourse pas les deux prêts : il manque {eur(-r.resteApresVente)}.</p>}
    </>
  )
}

export const outilRelais: Outil = {
  id: 'pret-relais',
  titre: 'Prêt relais',
  accroche: 'Acheter avant d’avoir vendu',
  categorie: 'acheteur',
  cles: ['prixActuel', 'capitalDu', 'mensualiteActuelle', 'prixNouveau', 'apport', 'quotiteRelais', 'franchiseTotale', 'moisRelais', 'tauxRelais', 'taux', 'duree', 'assurance', 'revenus', 'credits', 'honoraires', 'dept', 'neuf', 'primo'],
  resultat: (d) => {
    const r = relais(d)
    return {
      label: 'À payer chaque mois en attendant la vente',
      valeur: r.transition,
      format: eur,
      phrase: r.resteApresVente >= 0
        ? `Une fois votre bien vendu ${eur(d.prixActuel)}, il vous reste ${eur(r.resteApresVente)} et une mensualité de ${eur(r.nouveauMois)}.`
        : `Une fois votre bien vendu ${eur(d.prixActuel)}, il manque ${eur(-r.resteApresVente)} pour rembourser les prêts.`,
      faits: [
        { nom: 'Montant du relais', valeur: eur(r.relais) },
        { nom: 'Nouveau prêt', valeur: eur(r.nouveauPret) },
        { nom: 'Mensualité après la vente', valeur: eur(r.nouveauMois) },
      ],
    }
  },
  Champs: ChampsRelais,
  Visuel: VisuelRelais,
  sources: ['relais', 'tauxRelais', 'effort', 'tauxCredit', 'assurance', 'droits', 'emoluments'],
  titreVisuel: 'Pendant, puis après la vente',
  note: "La mensualité actuelle continue jusqu'à la vente, sauf si la banque rachète le prêt en cours. Le capital restant dû est supposé stable pendant la transition. Hors frais de garantie, indemnité de remboursement anticipé et impôt éventuel sur la plus-value.",
}

/* ---------- Travaux et DPE ---------- */

const travaux = (d: Dossier) =>
  travauxDpe({ prix: d.prix, travauxHT: d.travauxDpe, actuel: d.dpeActuel, vise: d.dpeVise, type: d.typeBien, revenuFiscal: d.revenuFiscal, personnes: d.personnes, idf: d.idf })

const texteLocation = (classe: Dpe) => {
  const annee = LOCATION_INTERDITE[classe]
  return annee === undefined ? null
    : annee <= 2026 ? `Depuis ${annee}, un logement classé ${classe} ne peut plus faire l'objet d'un nouveau bail.`
    : `À partir de ${annee}, un logement classé ${classe} ne pourra plus être loué avec un nouveau bail.`
}

function ChampsDpe() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Travaux, hors taxes" info="coutRenovation" valeur={d.travauxDpe} onChange={(travauxDpe) => modifier({ travauxDpe })} min={0} max={120_000} limite={5_000_000} pas={500} />
      <ClasseDpe champ="dpeActuel" label="DPE actuel" />
      <ClasseDpe champ="dpeVise" label="DPE visé après travaux" />
      <Prix label="Prix demandé" />
      <TypeBien />
      <Foyer />
      <Bascule label="Logement en Île-de-France" info="maPrimeRenov" aide="Les plafonds de revenus y sont plus élevés" valeur={d.idf} onChange={(idf) => modifier({ idf })} />
    </>
  )
}

function VisuelDpe() {
  const { d } = useDossier()
  const r = travaux(d)
  const location = texteLocation(d.dpeActuel)
  const etapes: Etape[] = [
    { nom: 'Travaux, TVA à 5,5 % comprise', valeur: r.ttc, type: 'total' },
    { nom: "MaPrimeRénov'", valeur: r.aide, type: 'moins' },
    { nom: 'Reste à payer', valeur: r.reste, type: 'total' },
  ]
  return (
    <>
      <Cascade etapes={etapes} />
      {!r.eligible && (
        <p className="alerte"><b>Pas d'aide à la rénovation d'ampleur.</b> {RENOVATION.classes.includes(d.dpeActuel) ? 'Il faut gagner au moins deux classes.' : 'Le logement doit être classé E, F ou G avant travaux.'}</p>
      )}
      <h3>L'argument de prix</h3>
      <dl className="lignes">
        <div><dt>Prix demandé, en classe {d.dpeActuel}</dt><dd>{eur(d.prix)}</dd></div>
        <div><dt>Valeur après travaux, en classe {d.dpeVise}<Info cle="valeurVerte" /></dt><dd>{eur(r.valeurApres)}</dd></div>
        <div><dt>Écart de valeur</dt><dd>{eurSigne(r.plusValeur)}</dd></div>
        <div><dt>Finançable par éco-prêt à taux zéro<Info cle="ecoPtz" /></dt><dd>{eur(Math.min(r.reste, RENOVATION.ecoPtz))}</dd></div>
      </dl>
      {location && <p className="aide">{location}<Info cle="locationDpe" /></p>}
    </>
  )
}

export const outilDpe: Outil = {
  id: 'travaux-dpe',
  titre: 'Travaux et DPE',
  accroche: 'Aides, reste à payer et argument de prix',
  categorie: 'acheteur',
  cles: ['travauxDpe', 'dpeActuel', 'dpeVise', 'prix', 'typeBien', 'revenuFiscal', 'personnes', 'idf'],
  resultat: (d) => {
    const r = travaux(d)
    const gain = DPE.indexOf(d.dpeActuel) - DPE.indexOf(d.dpeVise)
    return {
      label: 'Reste à payer pour les travaux',
      valeur: r.reste,
      format: eur,
      phrase: gain <= 0
        ? 'Choisissez une classe visée meilleure que la classe actuelle.'
        : r.plusValeur >= r.reste
          ? `Passer de ${d.dpeActuel} à ${d.dpeVise} peut ajouter ${eur(r.plusValeur)} de valeur, plus que le reste à payer.`
          : `Passer de ${d.dpeActuel} à ${d.dpeVise} peut ajouter ${eur(r.plusValeur)} de valeur. L'écart de ${eur(r.reste - r.plusValeur)} est un argument de négociation.`,
      faits: [
        { nom: "MaPrimeRénov' estimée", valeur: eur(r.aide) },
        { nom: 'Revenus du foyer', valeur: RENOVATION.profils[r.profil] },
        { nom: 'Écart de valeur', valeur: eurSigne(r.plusValeur) },
      ],
    }
  },
  Champs: ChampsDpe,
  Visuel: VisuelDpe,
  sources: ['maPrimeRenov', 'coutRenovation', 'valeurVerte', 'ecoPtz', 'locationDpe'],
  titreVisuel: 'Ce que les aides laissent à payer',
  note: "Barème 2026 pour un propriétaire occupant : celui de 2027 n'est pas encore publié. L'aide demande un logement de 15 ans ou plus, deux gestes d'isolation, des artisans RGE et un Accompagnateur Rénov'. Elle se demande avant les travaux. La valeur verte est une moyenne nationale : l'écart réel dépend du secteur. Les autres aides, comme celles des collectivités, ne sont pas comptées.",
}
