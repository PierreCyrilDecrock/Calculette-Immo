import type { Financement, Niveau, VenteLiee } from '../calc/vente'
import { useDossier, type Dossier } from '../dossier'
import { eur, nombre, pluriel } from '../format'
import { cleOffre, clesOffre, comparer, rangsOffres, type Rang } from '../offres'
import { Choix, Curseur, Liste, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Assurance, Departement, DepensesVendeur, Honoraires, Pret } from './communs'
import type { Outil } from './type'

/* ---------- Comparateur d'offres ---------- */

const FINANCEMENTS: Record<Financement, string> = {
  comptant: 'Sans prêt, fonds justifiés', accord: "Accord écrit d'une banque", etude: 'Simulation seulement', aucun: 'Aucun justificatif',
}
const VENTES: Record<VenteLiee, string> = { non: 'Aucun bien à vendre avant', compromis: 'Son bien est sous compromis', aVendre: 'Son bien reste à vendre' }
const NIVEAUX: Record<Niveau, string> = { 0: 'Fragile', 1: 'À vérifier', 2: 'Solide' }
type Offre = ReturnType<typeof comparer>['offres'][number]

function ChampsOffre({ n }: { n: Rang }) {
  const { d, modifier } = useDossier()
  const financement = d[cleOffre(n, 'Financement')]
  const nombreDe = (champ: 'Prix' | 'Apport' | 'Revenus' | 'Credits' | 'Mois') => ({
    label: `Offre ${n}, ${{ Prix: 'prix', Apport: 'apport', Revenus: 'revenus', Credits: 'crédits en cours', Mois: 'signature dans' }[champ]}`,
    valeur: d[cleOffre(n, champ)], onChange: (v: number) => modifier({ [cleOffre(n, champ)]: v }),
  })
  return (
    <>
      <Curseur {...nombreDe('Prix')} min={10_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Liste label={`Offre ${n}, financement`} info="conditionPret" valeur={financement} onChange={(v) => modifier({ [cleOffre(n, 'Financement')]: v })} options={Object.entries(FINANCEMENTS)} />
      <Plus titre={`Offre ${n} : acheteur et calendrier`}>
        {financement !== 'comptant' && (
          <>
            <Curseur {...nombreDe('Apport')} info="apportUsuel" min={0} max={500_000} limite={20_000_000} pas={1_000} />
            <Curseur {...nombreDe('Revenus')} min={0} max={15_000} limite={500_000} pas={100} unite="€ / mois" aide="Nets, pour tout le foyer. 0 si vous ne les connaissez pas" />
            <Curseur {...nombreDe('Credits')} min={0} max={5_000} limite={100_000} pas={10} unite="€ / mois" />
          </>
        )}
        <Liste label={`Offre ${n}, vente préalable`} valeur={d[cleOffre(n, 'Vente')]} onChange={(v) => modifier({ [cleOffre(n, 'Vente')]: v })} options={Object.entries(VENTES)} />
        <Curseur {...nombreDe('Mois')} min={1} max={12} limite={36} pas={0.5} unite="mois" aide="Jusqu'à l'acte chez le notaire" />
      </Plus>
    </>
  )
}

function ChampsOffres() {
  const { d, modifier, effacer } = useDossier()
  return (
    <>
      <Choix
        label="Offres à comparer" valeur={d.nbOffres >= 3 ? 3 : 2} options={[[2, 'Deux'], [3, 'Trois']]}
        onChange={(nbOffres) => {
          // Une troisième offre repart toujours de zéro : l'exemple ne passe pas pour une vraie offre.
          effacer(clesOffre(3))
          modifier({ nbOffres })
        }}
      />
      {rangsOffres(d).map((n) => <ChampsOffre key={n} n={n} />)}
      <Plus titre="Honoraires et dépenses du vendeur"><Honoraires /><DepensesVendeur /></Plus>
      <Plus titre="Prêt des acheteurs et échec d'une vente">
        <Pret /><Assurance /><Departement />
        <Curseur label="Temps perdu si la vente échoue" info="conditionPret" valeur={d.moisPerdus} onChange={(moisPerdus) => modifier({ moisPerdus })} min={1} max={18} limite={36} pas={0.5} unite="mois" />
      </Plus>
    </>
  )
}

const part = (n: number) => `${nombre(Math.round(n * 10) / 10)}\u00a0%`
/** Une limite atteinte de justesse ne doit pas se lire comme respectée : 35,02 % s'écrit 35,1 %. */
const partHaute = (n: number) => `${nombre(Math.ceil(n * 10 - 1e-6) / 10)}\u00a0%`

const criteres = (o: Offre): [string, string, Niveau][] => [
  ['Financement', FINANCEMENTS[o.financement], o.criteres.financement],
  ...(o.comptant ? [] : [
    ["Effort de l'acheteur", o.effort === null ? 'Revenus à demander' : `${partHaute(o.effort)} de ses revenus`, o.criteres.effort],
    ['Apport', `${part(o.partApport)} de son budget`, o.criteres.apport],
  ] as [string, string, Niveau][]),
  ['Vente préalable', VENTES[o.venteLiee], o.criteres.venteLiee],
]

function VisuelOffres() {
  const { d } = useDossier()
  const c = comparer(d)
  return (
    <>
      <ul className="offres">
        {c.offres.map((o) => (
          <li key={o.nom} className={o === c.sure ? 'sure' : undefined}>
            <h3>{o.nom} : {eur(o.prix)}<Marque niveau={o.niveau} /></h3>
            <p><b>{eur(o.reste)}</b> pour le vendeur, signature dans {pluriel(o.mois, 'mois')}</p>
            <dl>{criteres(o).map(([nom, texte, n]) => <div key={nom}><dt>{nom}</dt><dd>{texte}<Marque niveau={n} /></dd></div>)}</dl>
          </li>
        ))}
      </ul>
      <h3>Si une vente échoue<Info cle="conditionPret" /></h3>
      <p>Perdre {pluriel(d.moisPerdus, 'mois')} {c.coutEchec >= 0 ? 'coûterait' : 'rapporterait'} {eur(Math.abs(c.coutEchec))}, dépenses et évolution des prix comprises.</p>
    </>
  )
}
const Marque = ({ niveau }: { niveau: Niveau }) => <i className={`repere niveau-${niveau}`}>{NIVEAUX[niveau]}</i>

function phrase(d: Dossier) {
  const { sure, haute, seuil } = comparer(d)
  const prudence = sure.niveau === 0 ? 'Aucune offre n’est solide en l’état : demandez les justificatifs avant de choisir. ' : ''
  if (seuil === null) return `${prudence}L'${sure.nom.toLowerCase()} est à la fois la plus sûre et celle qui laisse le plus au vendeur.`
  const gain = `L'${haute.nom.toLowerCase()} laisserait ${eur(haute.reste - sure.reste)} de plus`
  return `${prudence}${gain}, mais elle ne vaut le risque qu'à partir de ${Math.max(1, Math.ceil(seuil))}\u00a0% de chances d'aboutir.`
}

export const outilOffres: Outil = {
  id: 'comparer-offres',
  titre: "Comparateur d'offres",
  accroche: 'La plus sûre, pas seulement la plus haute',
  categorie: 'vendeur',
  cles: ['nbOffres', ...clesOffre(1), ...clesOffre(2), ...clesOffre(3), 'moisPerdus', 'honoraires', 'interets', 'chargesMois', 'fonciere', 'taux', 'duree', 'assurance', 'dept'],
  resultat: (d) => {
    const { offres, sure } = comparer(d)
    return {
      label: `La plus sûre : ${sure.nom.toLowerCase()}, à ${eur(sure.prix)}`,
      valeur: sure.reste,
      format: eur,
      phrase: phrase(d),
      faits: offres.map((o) => ({ nom: `${o.nom}, ${eur(o.prix)} : ${NIVEAUX[o.niveau].toLowerCase()}`, valeur: eur(o.reste) })),
    }
  },
  Champs: ChampsOffres,
  Visuel: VisuelOffres,
  sources: ['conditionPret', 'effort', 'apportUsuel', 'tauxCredit', 'evolution'],
  titreVisuel: 'Les offres, point par point',
  note: "Chaque montant est le net vendeur, moins les dépenses jusqu'à la signature, avant remboursement du crédit et impôt éventuel. Une offre vaut son point le plus faible. L'effort est solide jusqu'à 33 %, à vérifier jusqu'à 35 %, limite des banques. Le pourcentage de chances suppose que l'offre sûre aboutit, et qu'une offre équivalente se retrouve après un échec. L'achat est supposé dans l'ancien, sans travaux.",
}
