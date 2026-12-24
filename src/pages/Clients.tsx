import { useState } from 'react'
import { essentiel } from '../bilan'
import { dossierClient, nomClient, type Client, type Projet } from '../donnees'
import { aujourdhui, useEtat } from '../etat'
import { FAMILLE } from '../fiche'
import { quand } from '../format'
import { aSauvegarder } from '../sauvegarde'
import { Barre, Chevron } from './Barre'

const ROLES: Record<Projet, string> = { vendre: 'Vente', acheter: 'Achat', investir: 'Investissement' }

export function Clients() {
  const { clients, client, creer, choisir, enregistre, sauvegarde } = useEtat()
  const tries = [...clients].sort((a, b) => b.ouvertLe.localeCompare(a.ouvertLe))
  const aProteger = aSauvegarder(clients, sauvegarde)
  return (
    <>
      <Barre titre="Mes clients" retour="#" vers="Retour à l'accueil" />
      <main className="page clients">
        <a className="bouton large" href="#fiche" onClick={creer}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Nouveau client
        </a>
        {client && <a className="bouton clair large" href="#" onClick={() => choisir('')}>Continuer sans client</a>}
        {!enregistre && <p className="alerte">Les fiches ne peuvent pas être enregistrées sur cet appareil. Vérifiez l'espace disponible, ou quittez la navigation privée.</p>}
        <ul>{tries.map((c, i) => <Fiche key={c.id} client={c} delai={i * 0.05} />)}</ul>
        {clients.length === 0 && <p className="phrase">Créez une fiche : vous saisissez les chiffres une fois, et toutes les calculettes du projet se remplissent.</p>}
        <a className="carte vers" href="#sauvegarde">
          <span>
            <b>{clients.length === 0 ? "Reprendre les fiches d'un autre appareil" : 'Sauvegarder ou transférer mes fiches'}</b>
            <small>{etatSauvegarde(clients.length, aProteger, sauvegarde)}</small>
          </span>
          <Chevron />
        </a>
        <p className="aide">Les fiches restent sur cet appareil. Rien n'en sort tant que vous ne partagez pas un PDF ou une sauvegarde, ou ne cherchez pas l'adresse du bien. Effacer les données du navigateur efface aussi les fiches.</p>
      </main>
    </>
  )
}

function etatSauvegarde(total: number, aProteger: number, derniere: number) {
  if (total === 0) return 'Avec votre fichier de sauvegarde'
  if (derniere === 0) return 'Aucune sauvegarde pour le moment'
  const date = `Dernière sauvegarde ${quand(aujourdhui(new Date(derniere)), aujourdhui())}`
  return aProteger === 0 ? date : `${date}, ${aProteger} ${aProteger > 1 ? 'fiches modifiées' : 'fiche modifiée'} depuis`
}

function Fiche({ client: c, delai }: { client: Client; delai: number }) {
  const { base, personnel, choisir, supprimer } = useEtat()
  const [confirmer, setConfirmer] = useState(false)
  const saisi = c.dossiers[c.projet] ?? {}
  const r = essentiel(c.projet, dossierClient(base, personnel, c.projet, saisi), saisi)
  return (
    <li className={FAMILLE[c.projet]} style={{ animationDelay: `${delai}s` }}>
      <a href="#" onClick={() => choisir(c.id)}>
        <span className="tete"><b>{nomClient(c)}</b><i>{ROLES[c.projet]}</i></span>
        <span className="apercu"><small>{r ? r.titre : 'Fiche à compléter'}</small>{r && <b>{r.valeur}</b>}</span>
      </a>
      <div>
        <small>Ouverte {quand(c.ouvertLe, aujourdhui())}</small>
        {confirmer
          ? <span><button type="button" onClick={() => supprimer(c.id)}>Supprimer définitivement</button><button type="button" onClick={() => setConfirmer(false)}>Garder</button></span>
          : <button type="button" aria-label={`Supprimer la fiche de ${nomClient(c)}`} onClick={() => setConfirmer(true)}>Supprimer</button>}
      </div>
    </li>
  )
}
