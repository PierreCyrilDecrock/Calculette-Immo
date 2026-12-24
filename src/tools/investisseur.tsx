import { rentabilite } from '../calc/moteurs'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurSigne, pourcent } from '../format'
import { Curseur, Plus } from '../ui/champs'
import { Cascade, type Etape } from '../ui/graphiques'
import { Assurance, Departement, Pret } from './communs'
import type { Outil } from './type'

export const locatif = (d: Dossier) =>
  rentabilite({
    prix: d.prixLoc, travaux: d.travauxLoc, loyer: d.loyer, vacance: d.vacance, charges: d.chargesLoc, fonciere: d.fonciereLoc,
    gestionPct: d.gestion, apport: d.apportLoc, taux: d.taux, annees: d.duree, assurance: d.assurance,
    dept: d.dept, neuf: false, primo: false, mobilier: 0,
  })

function Champs() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Prix d'achat" valeur={d.prixLoc} onChange={(prixLoc) => modifier({ prixLoc })} min={20_000} max={800_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Loyer hors charges" valeur={d.loyer} onChange={(loyer) => modifier({ loyer })} min={100} max={4_000} limite={100_000} pas={10} unite="€ / mois" />
      <Curseur label="Apport" valeur={d.apportLoc} onChange={(apportLoc) => modifier({ apportLoc })} min={0} max={300_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Travaux" valeur={d.travauxLoc} onChange={(travauxLoc) => modifier({ travauxLoc })} min={0} max={150_000} limite={5_000_000} pas={500} />
      <Plus titre="Charges et vacance">
        <Curseur label="Taxe foncière" valeur={d.fonciereLoc} onChange={(fonciereLoc) => modifier({ fonciereLoc })} min={0} max={5_000} limite={100_000} pas={50} unite="€ / an" />
        <Curseur label="Charges non récupérables" valeur={d.chargesLoc} onChange={(chargesLoc) => modifier({ chargesLoc })} min={0} max={6_000} limite={100_000} pas={50} unite="€ / an" aide="Copropriété, assurance, entretien" />
        <Curseur label="Mois sans locataire" valeur={d.vacance} onChange={(vacance) => modifier({ vacance })} min={0} max={6} limite={12} pas={0.5} unite="par an" />
        <Curseur label="Gestion locative" valeur={d.gestion} onChange={(gestion) => modifier({ gestion })} min={0} max={12} limite={30} pas={0.5} unite="%" />
      </Plus>
      <Plus titre="Crédit et département"><Pret /><Assurance /><Departement /></Plus>
    </>
  )
}

function Visuel() {
  const { d } = useDossier()
  const r = locatif(d)
  const depenses: Etape[] = [
    { nom: 'Vacance', valeur: r.mois.vacance, type: 'moins' },
    { nom: 'Gestion', valeur: r.mois.gestion, type: 'moins' },
    { nom: 'Charges', valeur: r.mois.charges, type: 'moins' },
    { nom: 'Taxe foncière', valeur: r.mois.fonciere, type: 'moins' },
    { nom: 'Crédit', valeur: r.mois.credit, type: 'moins' },
  ]
  return (
    <Cascade etapes={[
      { nom: 'Loyer du mois', valeur: r.mois.loyer, type: 'total' },
      ...depenses.filter((e) => e.valeur > 0),
      { nom: r.cashflow >= 0 ? 'Reste chaque mois' : 'À ajouter chaque mois', valeur: r.cashflow, type: 'total' },
    ]} />
  )
}

export const outilLocatif: Outil = {
  id: 'rentabilite',
  titre: 'Rentabilité locative',
  accroche: 'Brute, nette et cash-flow du mois',
  categorie: 'investisseur',
  cles: ['prixLoc', 'loyer', 'apportLoc', 'travauxLoc', 'fonciereLoc', 'chargesLoc', 'vacance', 'gestion', 'taux', 'duree', 'assurance', 'dept'],
  resultat: (d) => {
    const r = locatif(d)
    return {
      label: 'Rentabilité nette',
      valeur: r.nette,
      format: pourcent,
      phrase: r.cashflow >= 0
        ? `Une fois tout payé, il reste ${eur(r.cashflow)} par mois avant impôt.`
        : `Avec ${eur(d.apportLoc)} d'apport, il faut ajouter ${eur(-r.cashflow)} par mois pendant ${d.duree} ans, avant impôt.`,
      faits: [
        { nom: 'Rentabilité brute', valeur: pourcent(r.brute) },
        { nom: 'Cash-flow mensuel', valeur: eurSigne(r.cashflow) },
        { nom: 'Somme investie', valeur: eur(r.investi) },
      ],
    }
  },
  Champs,
  Visuel,
  sources: ['droits', 'emoluments', 'debours', 'tauxCredit', 'assurance'],
  titreVisuel: 'Le loyer, une fois tout payé',
  note: "Avant impôt sur les loyers. La rentabilité brute rapporte le loyer annuel au prix d'achat. La nette déduit charges, taxe foncière, gestion et vacance, et compte les frais de notaire et les travaux dans la somme investie. Hors garantie du prêt et frais de dossier.",
}
