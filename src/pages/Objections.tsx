import { VERIFIE_LE } from '../calc/baremes'
import { nomClient, type Client } from '../donnees'
import { useDossier, type Dossier } from '../dossier'
import { useEtat } from '../etat'
import { nomsManquants } from '../fiche'
import { incertitudesDe } from '../incertitudes'
import { OBJECTIONS, type Objection } from '../objections'
import { OUTILS } from '../tools'
import { PointsAConfirmer } from '../ui/AConfirmer'
import { Curseur } from '../ui/champs'
import { Barre } from './Barre'

export function Objections() {
  const { d } = useDossier()
  const { client } = useEtat()
  const barre = <Barre titre="Objections" retour="#" vers="Retour à l'accueil">{client && <a className="vers-fiche" href="#fiche">Fiche</a>}</Barre>
  if (client && client.projet !== 'vendre')
    return (
      <>
        {barre}
        <main className="page vide"><p>Ces réponses s'adressent à un vendeur. La fiche de {nomClient(client)} suit un autre projet.</p><a className="bouton" href="#fiche">Changer de projet</a></main>
      </>
    )
  const points = ['cout-attente', 'strategie-prix'].flatMap((id) => incertitudesDe(id, d))
  return (
    <>
      {barre}
      <main className="page objections vendeur">
        <p className="aide">{client ? `Réponses chiffrées avec la fiche de ${nomClient(client)}.` : "Sans client ouvert, les chiffres sont ceux de l'exemple ou de vos derniers réglages."} Touchez ce que dit le vendeur.</p>
        {OBJECTIONS.map((o) => <Bloc key={o.id} o={o} d={d} client={client} />)}
        <section className="carte"><h2>À confirmer</h2><PointsAConfirmer points={points} /></section>
        <p className="note">Avant remboursement du crédit et impôt éventuel sur la plus-value. Estimation non contractuelle, barèmes vérifiés le {VERIFIE_LE}.</p>
      </main>
    </>
  )
}

function Bloc({ o, d, client }: { o: Objection; d: Dossier; client: Client | null }) {
  const { saisi } = useEtat()
  const manque = client ? o.requis.filter((c) => !(c in saisi)) : []
  const r = o.reponse(d)
  const outil = OUTILS.find((x) => x.id === o.outil)!
  return (
    <details className="objection" name="objection">
      <summary><h2>« {o.titre(d)} »</h2></summary>
      {manque.length > 0
        ? <div className="reponse"><p>Il manque : {nomsManquants('vendre', manque).join(', ').toLowerCase()}.</p><a className="lien" href="#fiche">Compléter la fiche</a></div>
        : (
          <div className="reponse">
            <h3>{r.label}</h3>
            <p className="grand">{r.valeur}</p>
            <p className="phrase">{r.phrase}</p>
            {o.reglage && <div className="reglable"><Reglage cle={o.reglage} /></div>}
            <dl>{r.faits.map((f) => <div key={f.nom}><dt>{f.nom}</dt><dd>{f.valeur}</dd></div>)}</dl>
            <p className="relance"><b>À demander</b>{o.question}</p>
            <a className="lien" href={`#${outil.id}`}>Voir le détail dans {outil.titre}</a>
          </div>
        )}
    </details>
  )
}

function Reglage({ cle }: { cle: NonNullable<Objection['reglage']> }) {
  const { d, modifier } = useDossier()
  if (cle === 'mois') return <Curseur label="Mois d'attente" valeur={d.mois} onChange={(m) => modifier({ mois: Math.round(m) })} min={1} max={24} pas={1} unite="mois" />
  if (cle === 'surenchere') return <Curseur label="Surenchère de l'autre agence" valeur={d.surenchere} onChange={(surenchere) => modifier({ surenchere })} min={1_000} max={100_000} limite={5_000_000} pas={1_000} />
  return <Curseur label="Honoraires proposés ailleurs" valeur={d.honorairesConcurrent} onChange={(honorairesConcurrent) => modifier({ honorairesConcurrent })} min={0} max={12} limite={20} pas={0.1} unite="%" />
}
