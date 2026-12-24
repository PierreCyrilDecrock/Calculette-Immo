import { mensualite } from '../calc/moteurs'
import { rachatSoulte, viager, type Sexe } from '../calc/projets'
import { useDossier, type Dossier } from '../dossier'
import { eur, nombre, pourcent } from '../format'
import { Bascule, Choix, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Cascade, type Etape } from '../ui/graphiques'
import { Apport, Assurance, Pret } from './communs'
import type { Outil } from './type'

const duree = (n: number) => `${nombre(Math.round(n * 10) / 10)}\u00a0ans`

/* ---------- Viager ---------- */

const tetes = (d: Dossier, age = d.age): { sexe: Sexe; age: number }[] =>
  [{ sexe: d.sexe, age }, ...(d.couple ? [{ sexe: d.sexeConjoint, age: d.ageConjoint }] : [])]
const calculViager = (d: Dossier, age = d.age) =>
  viager({ valeur: d.valeurViager, loyer: d.loyerViager, occupe: d.viagerOccupe, bouquetPct: d.bouquet, tauxTechnique: d.tauxTechnique, tetes: tetes(d, age) })

const SEXES: [Sexe, string][] = [['femme', 'Femme'], ['homme', 'Homme']]

function ChampsViager() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Valeur du bien libre" valeur={d.valeurViager} onChange={(valeurViager) => modifier({ valeurViager })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Choix label="Vente par" valeur={d.couple ? 1 : 0} onChange={(c) => modifier({ couple: c === 1 })} options={[[0, 'Une personne'], [1, 'Un couple']]} />
      <Choix label={d.couple ? 'Première personne' : 'Vendeur'} info="esperanceVie" valeur={d.sexe} onChange={(sexe) => modifier({ sexe })} options={SEXES} />
      <Curseur label={d.couple ? 'Âge de la première personne' : 'Âge du vendeur'} valeur={d.age} onChange={(a) => modifier({ age: Math.round(a) })} min={60} max={90} pas={1} unite="ans" />
      {d.couple && <Choix label="Seconde personne" valeur={d.sexeConjoint} onChange={(sexeConjoint) => modifier({ sexeConjoint })} options={SEXES} />}
      {d.couple && <Curseur label="Âge de la seconde personne" valeur={d.ageConjoint} onChange={(a) => modifier({ ageConjoint: Math.round(a) })} min={60} max={90} pas={1} unite="ans" />}
      <Bascule label="Le vendeur reste dans le logement" info="viagerOccupe" aide="Viager occupé" valeur={d.viagerOccupe} onChange={(viagerOccupe) => modifier({ viagerOccupe })} />
      {d.viagerOccupe && <Curseur label="Loyer que vaudrait le bien" valeur={d.loyerViager} onChange={(loyerViager) => modifier({ loyerViager })} min={200} max={4_000} limite={50_000} pas={10} unite="€ / mois" />}
      <Curseur label="Bouquet" info="viagerOccupe" valeur={d.bouquet} onChange={(bouquet) => modifier({ bouquet })} min={0} max={100} pas={1} unite="%" aide={`Soit ${eur(calculViager(d).bouquet)} versés à la signature`} />
      <Plus titre="Taux de calcul">
        <Curseur label="Taux technique" info="tauxTechnique" valeur={d.tauxTechnique} onChange={(tauxTechnique) => modifier({ tauxTechnique })} min={0} max={6} limite={10} pas={0.1} unite="%" />
      </Plus>
    </>
  )
}

function VisuelViager() {
  const { d, modifier } = useDossier()
  const v = calculViager(d)
  const etapes: Etape[] = [
    { nom: 'Valeur du bien libre', valeur: d.valeurViager, type: 'total' },
    { nom: "Droit d'usage et d'habitation", valeur: v.occupation, type: 'moins' },
    { nom: 'Valeur occupée', valeur: v.valeurOccupee, type: 'total' },
    { nom: 'Bouquet', valeur: v.bouquet, type: 'moins' },
    { nom: 'Converti en rente', valeur: v.capitalRente, type: 'total' },
  ]
  return (
    <>
      <Cascade etapes={d.viagerOccupe ? etapes : [etapes[0], ...etapes.slice(3)]} />
      <h3>La rente selon l'âge{d.couple ? ' de la première personne' : ''}</h3>
      <ul className="paliers">
        {[65, 70, 75, 80, 85].map((a) => {
          const r = calculViager(d, a)
          return <li key={a} className={a === d.age ? 'actif' : undefined}><span>{a} ans, bouquet {eur(r.bouquet)}</span><b>{eur(r.rente)} / mois</b></li>
        })}
      </ul>
      <button type="button" className="lien" onClick={() => modifier({ valeurViager: d.prix })}>Reprendre le prix de vos calculettes : {eur(d.prix)}</button>
    </>
  )
}

export const outilViager: Outil = {
  id: 'viager',
  titre: 'Viager',
  accroche: 'Le bouquet et la rente',
  categorie: 'particulier',
  cles: ['valeurViager', 'couple', 'sexe', 'age', 'sexeConjoint', 'ageConjoint', 'viagerOccupe', 'loyerViager', 'bouquet', 'tauxTechnique'],
  resultat: (d) => {
    const v = calculViager(d)
    return {
      label: 'Rente mensuelle',
      valeur: v.rente,
      format: eur,
      phrase: `L'acheteur verse ${eur(v.bouquet)} à la signature, puis ${eur(v.rente)} par mois, pendant ${duree(v.annees)} en moyenne.`,
      faits: [
        { nom: 'Bouquet', valeur: eur(v.bouquet) },
        { nom: "Décote d'occupation", valeur: pourcent(v.decote) },
        { nom: 'Part imposable de la rente', valeur: `${v.imposable}\u00a0%` },
      ],
    }
  },
  Champs: ChampsViager,
  Visuel: VisuelViager,
  sources: ['esperanceVie', 'viagerOccupe', 'tauxTechnique', 'renteImposable'],
  titreVisuel: 'De la valeur du bien à la rente',
  note: "Le calcul repose sur l'espérance de vie moyenne : la durée réelle est inconnue, c'est le principe du viager. Pour un couple, la rente est versée jusqu'au second décès. Les notaires et les spécialistes utilisent leurs propres barèmes, avec des résultats parfois différents. La rente est en général indexée chaque année.",
}

/* ---------- Rachat de soulte ---------- */

const soulte = (d: Dossier) => rachatSoulte({ valeur: d.prix, capitalDu: d.capitalDu, partSortant: d.partSortant, separation: d.separation, apport: d.apport })

function ChampsSoulte() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Valeur du bien" valeur={d.prix} onChange={(prix) => modifier({ prix })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Capital restant dû" valeur={d.capitalDu} onChange={(capitalDu) => modifier({ capitalDu })} min={0} max={800_000} limite={20_000_000} pas={1_000} />
      <Curseur label="Part de celui qui sort" valeur={d.partSortant} onChange={(partSortant) => modifier({ partSortant })} min={1} max={99} pas={1} unite="%" />
      <Choix label="Situation" info="droitPartage" valeur={d.separation ? 1 : 0} onChange={(c) => modifier({ separation: c === 1 })} options={[[1, 'Divorce ou Pacs'], [0, 'Succession, autre']]} />
      <Apport />
      <Plus titre="Nouveau crédit"><Pret /><Assurance /></Plus>
    </>
  )
}

function VisuelSoulte() {
  const { d } = useDossier()
  const s = soulte(d)
  const etapes: Etape[] = [
    { nom: 'Soulte à verser', valeur: s.soulte, type: 'plus' },
    { nom: 'Crédit en cours repris', valeur: d.capitalDu, type: 'plus' },
    { nom: 'Droit de partage', valeur: s.droit, type: 'plus' },
    { nom: 'Notaire et formalités', valeur: s.notaire + s.formalites, type: 'plus' },
  ]
  return (
    <>
      <Cascade etapes={[
        ...etapes.filter((e) => e.valeur > 0),
        { nom: 'À financer', valeur: s.total, type: 'total' },
        { nom: 'Apport', valeur: Math.min(d.apport, s.total), type: 'moins' },
        { nom: 'À emprunter', valeur: s.emprunt, type: 'total' },
      ]} />
      <h3>Le partage</h3>
      <dl className="lignes">
        <div><dt>Valeur nette, crédit déduit</dt><dd>{eur(s.net)}</dd></div>
        <div><dt>Part de celui qui sort, {nombre(d.partSortant)} %</dt><dd>{eur(s.soulte)}</dd></div>
        <div><dt>Part de celui qui garde le bien</dt><dd>{eur(s.partConservee)}</dd></div>
        <div><dt>Droit de partage<Info cle="droitPartage" /></dt><dd>{eur(s.droit)}</dd></div>
        <div><dt>Notaire, TVA comprise<Info cle="emolumentsPartage" /></dt><dd>{eur(s.notaire)}</dd></div>
      </dl>
    </>
  )
}

export const outilSoulte: Outil = {
  id: 'rachat-soulte',
  titre: 'Rachat de soulte',
  accroche: 'Garder le bien après une séparation ou une succession',
  categorie: 'particulier',
  cles: ['prix', 'capitalDu', 'partSortant', 'separation', 'apport', 'taux', 'duree', 'assurance'],
  resultat: (d) => {
    const s = soulte(d)
    const m = mensualite(s.emprunt, d.taux, d.duree, d.assurance).total
    return {
      label: 'Soulte à verser',
      valeur: s.soulte,
      format: eur,
      phrase: s.soulte < 1
        ? 'Le crédit dépasse la valeur du bien : il n’y a pas de soulte à verser.'
        : s.emprunt > 0
          ? `Pour garder le bien, il faut emprunter ${eur(s.emprunt)}, soit ${eur(m)} par mois sur ${d.duree} ans.`
          : "L'apport suffit pour garder le bien sans emprunter.",
      faits: [
        { nom: 'Frais de partage', valeur: eur(s.frais) },
        { nom: 'Total à financer', valeur: eur(s.total) },
        { nom: 'Mensualité', valeur: eur(m) },
      ],
    }
  },
  Champs: ChampsSoulte,
  Visuel: VisuelSoulte,
  sources: ['droitPartage', 'emolumentsPartage', 'debours', 'tauxCredit'],
  titreVisuel: "Ce qu'il faut financer",
  note: "Le crédit en cours est supposé repris en entier par celui qui garde le bien, dans un nouveau prêt. Hors garantie et indemnité de remboursement anticipé. Le taux de 1,10 % vaut pour un divorce, une séparation de corps ou la fin d'un Pacs ; des concubins paient 2,50 %. Le partage de tout un patrimoine se calcule sur l'ensemble des biens.",
}
