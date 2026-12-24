import { HCSF } from '../calc/baremes'
import { amortissement, budgetTotal, capaciteEmprunt, ecartNegociation, fraisNotaire, mensualite, prixMaximum } from '../calc/moteurs'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurCents, eurCourt, nombre, pourcent } from '../format'
import { Bascule, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Anneau, Cascade, Colonnes, Jauge, Legende, Tableau, type Etape } from '../ui/graphiques'
import { Apport, Assurance, Departement, NeufPrimo, Pret, Prix } from './communs'
import type { Outil } from './type'

const notaire = (d: Dossier) => ({ dept: d.dept, neuf: d.neuf, primo: d.primo, mobilier: d.mobilier })

/* ---------- Capacité d'emprunt ---------- */

const capacite = (d: Dossier, duree = d.duree) => {
  const c = capaciteEmprunt(d.revenus, d.credits, d.taux, duree, d.assurance)
  return { ...c, prix: prixMaximum(c.capital + d.apport, { ...notaire(d), mobilier: 0 }) }
}
const DUREES = [10, 15, 20, 25]

function ChampsCapacite() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Revenus nets du foyer" valeur={d.revenus} onChange={(revenus) => modifier({ revenus })} min={1_000} max={15_000} limite={200_000} pas={50} unite="€ / mois" />
      <Curseur label="Crédits en cours" valeur={d.credits} onChange={(credits) => modifier({ credits })} min={0} max={3_000} limite={100_000} pas={10} unite="€ / mois" />
      <Apport />
      <Pret />
      <Plus titre="Assurance et lieu d'achat"><Assurance /><Departement /><NeufPrimo /></Plus>
    </>
  )
}

function VisuelCapacite() {
  const { d, modifier } = useDossier()
  const c = capacite(d)
  const donnees = DUREES.map((n) => ({ nom: `${n} ans`, valeurs: [capacite(d, n).prix] }))
  const effort = ((c.mensualiteMax + d.credits) / d.revenus) * 100
  return (
    <>
      <Colonnes
        donnees={donnees} series={[{ nom: 'Prix maximum', couleur: 'var(--accent)' }]} etiquettes
        actif={DUREES.includes(d.duree) ? DUREES.indexOf(d.duree) : undefined} onActif={(i) => modifier({ duree: DUREES[i] })}
        description={donnees.map((x) => `${x.nom} : ${eur(x.valeurs[0])}`).join(', ')}
      />
      <p className="aide">Prix maximum selon la durée, au même taux. Touchez une colonne pour la choisir.</p>
      <Jauge nom="Taux d'effort, crédits en cours compris" valeur={effort} limite={HCSF.effortMax} max={60} texte={pourcent(effort)} info={<Info cle="effort" />} />
    </>
  )
}

export const outilCapacite: Outil = {
  id: 'capacite-emprunt',
  titre: "Capacité d'achat",
  accroche: 'Le prix maximum, frais de notaire déduits',
  categorie: 'acheteur',
  cles: ['revenus', 'credits', 'apport', 'taux', 'duree', 'assurance', 'dept', 'neuf', 'primo'],
  resultat: (d) => {
    const c = capacite(d)
    return {
      label: "Prix d'achat maximum",
      valeur: c.prix,
      format: eur,
      phrase: c.capital > 0
        ? `En empruntant ${eur(c.capital)} sur ${d.duree} ans, vous pouvez viser un bien jusqu'à ${eur(c.prix)}, frais de notaire compris dans le budget.`
        : `Les crédits en cours atteignent déjà la limite de ${HCSF.effortMax} % des revenus.`,
      faits: [
        { nom: 'Emprunt possible', valeur: eur(c.capital) },
        { nom: 'Mensualité maximum', valeur: eur(c.mensualiteMax) },
        { nom: 'Reste à vivre', valeur: eur(c.resteAVivre) },
      ],
    }
  },
  Champs: ChampsCapacite,
  Visuel: VisuelCapacite,
  sources: ['effort', 'tauxCredit', 'assurance', 'droits', 'premierAchat', 'emoluments'],
  titreVisuel: 'Allonger la durée, élargir la recherche',
  note: `Règle du Haut Conseil de stabilité financière : ${HCSF.effortMax} % des revenus au maximum, assurance comprise, sur ${HCSF.dureeMax} ans. Les banques peuvent y déroger pour une partie des dossiers et regardent aussi le reste à vivre. Hors frais de garantie et de dossier.`,
}

/* ---------- Mensualités ---------- */

function ChampsMensualite() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Montant emprunté" valeur={d.montant} onChange={(montant) => modifier({ montant })} min={10_000} max={800_000} limite={20_000_000} pas={1_000} />
      <Pret />
      <Assurance />
    </>
  )
}

const SERIES = [
  { nom: 'Capital', couleur: 'var(--s1)' },
  { nom: 'Intérêts', couleur: 'var(--s2)' },
  { nom: 'Assurance', couleur: 'var(--s3)' },
]

function VisuelMensualite() {
  const { d } = useDossier()
  const t = amortissement(d.montant, d.taux, d.duree, d.assurance)
  return (
    <>
      <Legende series={SERIES} />
      <Colonnes
        donnees={t.map((l) => ({ nom: String(l.annee), valeurs: [l.capital, l.interets, l.assurance] }))} series={SERIES}
        description={`Remboursements par année sur ${d.duree} ans. La première année compte ${eur(t[0].interets)} d'intérêts, la dernière ${eur(t.at(-1)!.interets)}.`}
      />
      <p className="aide">Versements par année de prêt. Touchez une colonne pour voir le détail.</p>
      <Tableau
        entetes={['Année', 'Capital', 'Intérêts', 'Assurance', 'Reste dû']}
        lignes={t.map((l) => [String(l.annee), eur(l.capital), eur(l.interets), eur(l.assurance), eur(l.restant)])}
      />
    </>
  )
}

export const outilMensualite: Outil = {
  id: 'mensualites',
  titre: 'Mensualités',
  accroche: "Assurance comprise, année par année",
  categorie: 'acheteur',
  cles: ['montant', 'taux', 'duree', 'assurance'],
  resultat: (d) => {
    const m = mensualite(d.montant, d.taux, d.duree, d.assurance)
    const cout = m.interets + m.assuranceTotale
    return {
      label: 'Mensualité, assurance comprise',
      valeur: m.total,
      format: eurCents,
      phrase: `Pour ${eur(d.montant)} empruntés sur ${d.duree} ans, le crédit coûte ${eur(cout)} au total.`,
      faits: [
        { nom: 'Intérêts', valeur: eur(m.interets) },
        { nom: 'Assurance', valeur: eur(m.assuranceTotale) },
        { nom: 'Revenus nécessaires', valeur: `${eur(m.total / (HCSF.effortMax / 100))} / mois` },
      ],
    }
  },
  Champs: ChampsMensualite,
  Visuel: VisuelMensualite,
  sources: ['tauxCredit', 'assurance', 'effort'],
  titreVisuel: "La part d'intérêts diminue chaque année",
  note: "Prêt amortissable à taux fixe et mensualités constantes, avec une assurance calculée sur le capital de départ. Revenus nécessaires : 35 % d'effort, sans autre crédit. Hors frais de dossier et de garantie.",
}

/* ---------- Frais de notaire ---------- */

function ChampsNotaire() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Prix d'achat" />
      <Departement />
      <NeufPrimo />
      <Curseur label="Mobilier inclus dans le prix" valeur={d.mobilier} onChange={(mobilier) => modifier({ mobilier })} min={0} max={30_000} limite={500_000} pas={500} aide="Cuisine équipée, électroménager : à justifier, et à déduire de la base" />
    </>
  )
}

function VisuelNotaire() {
  const { d } = useDossier()
  const f = fraisNotaire(d.prix, notaire(d))
  return (
    <Anneau
      centre={eur(f.total)} sousCentre={`${pourcent((f.total / d.prix) * 100)} du prix`}
      parts={[
        { nom: 'Taxes, État et collectivités', valeur: f.taxes, couleur: 'var(--s1)', info: <Info cle={d.neuf ? 'neuf' : 'droits'} /> },
        { nom: 'Rémunération du notaire, TTC', valeur: f.notaire, couleur: 'var(--s2)', info: <Info cle="emoluments" /> },
        { nom: 'Formalités et débours', valeur: f.debours, couleur: 'var(--s3)', info: <Info cle="debours" /> },
      ]}
    />
  )
}

export const outilNotaire: Outil = {
  id: 'frais-notaire',
  titre: 'Frais de notaire',
  accroche: 'Ancien ou neuf, selon le département',
  categorie: 'acheteur',
  cles: ['prix', 'dept', 'neuf', 'primo', 'mobilier'],
  resultat: (d) => {
    const f = fraisNotaire(d.prix, notaire(d))
    const gainPrimo = fraisNotaire(d.prix, { ...notaire(d), primo: false }).total - fraisNotaire(d.prix, { ...notaire(d), primo: true }).total
    return {
      label: 'Frais de notaire estimés',
      valeur: f.total,
      format: eur,
      phrase: d.primo && !d.neuf && gainPrimo > 0.5
        ? `Votre premier achat réduit les droits de ${eur(gainPrimo)}.`
        : d.neuf
          ? `Dans le neuf, les taxes sont réduites : ${eur(f.taxes)}, contre ${eur(fraisNotaire(d.prix, { ...notaire(d), neuf: false }).taxes)} dans l'ancien.`
          : `Le notaire ne garde que ${eur(f.notaire)}, TVA comprise. Le reste part surtout en taxes.`,
      faits: [
        { nom: 'Part du prix', valeur: pourcent((f.total / d.prix) * 100) },
        { nom: 'Taxes', valeur: eur(f.taxes) },
        { nom: 'Prix et frais', valeur: eur(d.prix + f.total) },
      ],
    }
  },
  Champs: ChampsNotaire,
  Visuel: VisuelNotaire,
  sources: ['droits', 'premierAchat', 'neuf', 'emoluments', 'debours'],
  titreVisuel: 'Où partent ces frais',
  note: "Droits de mutation au barème du 1er juin 2026. Les formalités et débours sont estimés à 1 200 €, plus 0,1 % de contribution de sécurité immobilière. Certains départements accordent d'autres réductions aux premiers acheteurs. Estimation moins précise en outre-mer, où les tarifs et la TVA diffèrent.",
}

/* ---------- Budget total ---------- */

const budget = (d: Dossier) =>
  budgetTotal({ ...notaire(d), prix: d.prix, honorairesPct: d.honoraires, chargeAcquereur: d.chargeAcquereur, travaux: d.travauxAchat, garantiePct: d.garantie, dossier: d.fraisDossier, apport: d.apport })

function ChampsBudget() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Prix affiché, honoraires inclus" />
      <Curseur label="Travaux" valeur={d.travauxAchat} onChange={(travauxAchat) => modifier({ travauxAchat })} min={0} max={200_000} limite={10_000_000} pas={500} />
      <Apport />
      <Departement />
      <NeufPrimo />
      <Plus titre="Honoraires et frais bancaires">
        <Bascule label="Honoraires à la charge de l'acquéreur" aide="Ils sortent alors de la base des frais de notaire" valeur={d.chargeAcquereur} onChange={(chargeAcquereur) => modifier({ chargeAcquereur })} />
        {d.chargeAcquereur && <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" />}
        <Curseur label="Garantie du prêt" info="garantie" valeur={d.garantie} onChange={(garantie) => modifier({ garantie })} min={0} max={3} pas={0.1} unite="%" aide="Ordre de grandeur pour une caution : 1,3 % du prêt" />
        <Curseur label="Frais de dossier" valeur={d.fraisDossier} onChange={(fraisDossier) => modifier({ fraisDossier })} min={0} max={3_000} limite={50_000} pas={50} />
      </Plus>
      <Plus titre="Conditions du prêt"><Pret /><Assurance /></Plus>
    </>
  )
}

function VisuelBudget() {
  const { d } = useDossier()
  const b = budget(d)
  const etapes: Etape[] = [
    { nom: 'Prix du bien', valeur: b.bien, type: 'plus' },
    { nom: "Honoraires d'agence", valeur: b.honoraires, type: 'plus' },
    { nom: 'Frais de notaire', valeur: b.notaire, type: 'plus' },
    { nom: 'Travaux', valeur: b.travaux, type: 'plus' },
    { nom: 'Garantie et dossier', valeur: b.garantie + b.dossier, type: 'plus' },
  ]
  return (
    <Cascade etapes={[
      ...etapes.filter((e) => e.valeur > 0),
      { nom: 'Budget total', valeur: b.total, type: 'total' },
      { nom: 'Apport', valeur: Math.min(d.apport, b.total), type: 'moins' },
      { nom: 'À emprunter', valeur: b.emprunt, type: 'total' },
    ]} />
  )
}

export const outilBudget: Outil = {
  id: 'budget-total',
  titre: 'Budget total',
  accroche: 'Tout compris, du prix aux frais bancaires',
  categorie: 'acheteur',
  cles: ['prix', 'honoraires', 'chargeAcquereur', 'travauxAchat', 'apport', 'dept', 'neuf', 'primo', 'mobilier', 'garantie', 'fraisDossier', 'taux', 'duree', 'assurance'],
  resultat: (d) => {
    const b = budget(d)
    const m = mensualite(b.emprunt, d.taux, d.duree, d.assurance).total
    return {
      label: "Budget total de l'achat",
      valeur: b.total,
      format: eur,
      phrase: b.emprunt > 0
        ? `Avec ${eur(d.apport)} d'apport, il reste ${eur(b.emprunt)} à emprunter, soit ${eur(m)} par mois sur ${d.duree} ans.`
        : "L'apport couvre tout l'achat, sans emprunt.",
      faits: [
        { nom: 'À emprunter', valeur: eur(b.emprunt) },
        { nom: 'Mensualité', valeur: eur(m) },
        { nom: 'En plus du prix affiché', valeur: eur(b.total - d.prix) },
      ],
    }
  },
  Champs: ChampsBudget,
  Visuel: VisuelBudget,
  sources: ['droits', 'premierAchat', 'emoluments', 'debours', 'garantie', 'tauxCredit'],
  titreVisuel: "Du prix affiché à l'emprunt",
  note: 'Les frais de garantie et de dossier varient selon la banque. Mensualité calculée avec le taux, la durée et l\'assurance de vos autres calculettes.',
}

/* ---------- Négociation ---------- */

const nego = (d: Dossier) => ecartNegociation(d.prix, d.offre, d.apport, d.taux, d.duree, d.assurance)

function ChampsNego() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Prix demandé" />
      <Curseur label="Prix proposé" valeur={d.offre} onChange={(offre) => modifier({ offre })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Pret />
      <Plus titre="Apport et assurance"><Apport /><Assurance /></Plus>
    </>
  )
}

function VisuelNego() {
  const { d } = useDossier()
  const n = nego(d)
  return (
    <>
      <Colonnes
        donnees={[{ nom: `À ${eurCourt(d.prix)}`, valeurs: [n.a] }, { nom: `À ${eurCourt(d.offre)}`, valeurs: [n.b] }]}
        series={[{ nom: 'Mensualité', couleur: 'var(--accent)' }]} etiquettes
        description={`Mensualité de ${eur(n.a)} au prix demandé et de ${eur(n.b)} au prix proposé.`}
      />
      <p className="aide">Mensualité à chaque prix, assurance comprise, avec le même apport.</p>
      <h3>Ce que pèse un écart de prix</h3>
      <ul className="paliers">
        {[5_000, 10_000, 15_000, 20_000, 30_000].map((e) => (
          <li key={e}><span>{eur(e)}</span><b>{eur(mensualite(e, d.taux, d.duree, d.assurance).total)} / mois</b></li>
        ))}
      </ul>
    </>
  )
}

export const outilNego: Outil = {
  id: 'negociation',
  titre: 'Négociation',
  accroche: "L'écart de prix, traduit en euros par mois",
  categorie: 'acheteur',
  cles: ['prix', 'offre', 'apport', 'taux', 'duree', 'assurance'],
  resultat: (d) => {
    const n = nego(d)
    return {
      label: 'Écart par mois',
      valeur: n.parMois,
      format: eur,
      phrase: n.ecart < 1
        ? 'Les deux prix sont identiques : il ne reste plus rien à négocier.'
        : `${eur(n.ecart)} d'écart, c'est ${eurCents(n.parJour)} par jour sur ${d.duree} ans.`,
      faits: [
        { nom: 'Écart de prix', valeur: eur(n.ecart) },
        { nom: 'En pourcentage', valeur: `${nombre(Math.round((n.ecart / d.prix) * 1000) / 10)}\u00a0%` },
        { nom: 'Coût total avec crédit', valeur: eur(n.parMois * 12 * d.duree) },
      ],
    }
  },
  Champs: ChampsNego,
  Visuel: VisuelNego,
  sources: ['tauxCredit', 'assurance'],
  titreVisuel: 'La mensualité à chaque prix',
  note: "L'écart est supposé financé par le crédit, avec le même apport. Les frais de notaire varient eux aussi avec le prix et ne sont pas comptés ici.",
}
