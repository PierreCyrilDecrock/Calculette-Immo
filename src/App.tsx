import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { AffichageContexte, useAffichage, useAffichageRacine } from './affichage'
import { VERIFIE_LE } from './calc/baremes'
import { perimes, perimesPour } from './calc/echeances'
import { SOURCES } from './calc/sources'
import { initiales, nomClient } from './donnees'
import { DossierContexte, useDossier, type Dossier } from './dossier'
import { aujourdhui, EtatContexte, useEtat, useEtatRacine } from './etat'
import { estPrete, FAMILLE, manquants, nomsManquants } from './fiche'
import { pluriel } from './format'
import { incertitudesDe } from './incertitudes'
import { Baremes, Taux } from './pages/Baremes'
import { Chevron } from './pages/Barre'
import { Clients } from './pages/Clients'
import { Fiche } from './pages/Fiche'
import { Objections } from './pages/Objections'
import { Pdf } from './pages/Pdf'
import { Presentation } from './pages/Presentation'
import { Profil } from './pages/Profil'
import { RendezVous } from './pages/RendezVous'
import { Sauvegarde } from './pages/Sauvegarde'
import { Reglages } from './Reglages'
import { Rue } from './Rue'
import { OUTILS } from './tools'
import { CATEGORIES, type Categorie, type Outil } from './tools/type'
import { Pastilles, PointsAConfirmer } from './ui/AConfirmer'
import { mouvementReduit } from './ui/anime'
import { Compteur } from './ui/champs'
import { Info } from './ui/Info'
import { Perimes } from './ui/Perimes'

const REGLAGES = 'reglages'
const PAGES: Record<string, { titre: string; Page: ComponentType }> = {
  [REGLAGES]: { titre: 'Réglages', Page: Reglages },
  clients: { titre: 'Mes clients', Page: Clients },
  fiche: { titre: 'Fiche client', Page: Fiche },
  objections: { titre: 'Objections', Page: Objections },
  presenter: { titre: 'Présentation', Page: Presentation },
  pdf: { titre: 'PDF pour le client', Page: Pdf },
  profil: { titre: 'Mon profil', Page: Profil },
  sauvegarde: { titre: 'Sauvegarde', Page: Sauvegarde },
  baremes: { titre: 'Taux et barèmes', Page: Baremes },
  taux: { titre: 'Taux du crédit', Page: Taux },
  'rendez-vous': { titre: 'Préparer un rendez-vous', Page: RendezVous },
}
type Ecran = Outil | string | null
const ecranCourant = (): Ecran => {
  const id = location.hash.slice(1)
  return Object.hasOwn(PAGES, id) ? id : OUTILS.find((o) => o.id === id) ?? null
}

/** Change d'écran avec une transition fluide quand le navigateur le permet. */
function transition(maj: () => void) {
  if (!document.startViewTransition || mouvementReduit()) return maj()
  // Un second changement d'écran, très rapproché, annule la première animation : ce n'est pas une erreur.
  document.startViewTransition(() => flushSync(maj)).ready.catch(() => {})
}

export function App() {
  const { dossier, etat } = useEtatRacine()
  const affichage = useAffichageRacine()
  const [ecran, setEcran] = useState(ecranCourant)
  const defilement = useRef(0)

  useEffect(() => {
    const suivre = () => {
      const suivant = ecranCourant()
      transition(() => {
        setEcran((avant) => {
          if (!avant && suivant) defilement.current = scrollY
          return suivant
        })
      })
    }
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  // L'accueil retrouve sa position ; les autres écrans s'ouvrent toujours en haut.
  useEffect(() => {
    scrollTo({ top: ecran ? 0 : defilement.current, behavior: 'instant' })
    const titre = typeof ecran === 'string' ? PAGES[ecran].titre : ecran?.titre
    document.title = titre ? `${titre} · Calculette Immo` : 'Calculette Immo'
  }, [ecran])

  // Avec un client ouvert, le PDF est chargé d'avance : il se crée même sans réseau.
  const avecClient = etat.client !== null
  useEffect(() => {
    if (!avecClient) return
    const t = setTimeout(() => { import('./pdf/document').catch(() => {}) }, 3_000)
    return () => clearTimeout(t)
  }, [avecClient])

  const Vue = typeof ecran === 'string' ? PAGES[ecran].Page : null
  return (
    <EtatContexte.Provider value={etat}>
      <DossierContexte.Provider value={dossier}>
        <AffichageContexte.Provider value={affichage}>
          {Vue ? <Vue /> : ecran ? <Page key={(ecran as Outil).id} outil={ecran as Outil} /> : <Accueil />}
        </AffichageContexte.Provider>
      </DossierContexte.Provider>
    </EtatContexte.Provider>
  )
}

const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Accueil({ jour = aujourdhui() }: { jour?: string }) {
  const { d } = useDossier()
  const { client, saisi, marche } = useEtat()
  const { masquees } = useAffichage()
  // La famille du client en cours passe en premier.
  const familles = client ? [...CATEGORIES].sort((a, b) => Number(b.id === FAMILLE[client.projet]) - Number(a.id === FAMILLE[client.projet])) : CATEGORIES
  const affichees = OUTILS.filter((o) => !masquees.includes(o.id))
  const [recherche, setRecherche] = useState('')
  const filtre = sansAccent(recherche.trim())
  const visibles = affichees.filter((o) => sansAccent(`${o.titre} ${o.accroche}`).includes(filtre))
  const aller = useCallback((c: Categorie) => {
    setRecherche('')
    requestAnimationFrame(() =>
      document.getElementById(`famille-${c}`)?.scrollIntoView({ behavior: mouvementReduit() ? 'auto' : 'smooth' }))
  }, [])

  return (
    <>
      <header className="ciel">
        <div className="page">
          <a className="acces" href={`#${REGLAGES}`} aria-label="Réglages"><Curseurs /></a>
          <p className="marque"><Logo />Calculette Immo</p>
          {client ? (
            <>
              <h1 className="sr">Calculettes de {nomClient(client)}</h1>
              <div className="client">
                <a href="#fiche"><i aria-hidden="true">{initiales(client)}</i><span><small>Client en cours</small><b>{nomClient(client)}</b></span></a>
                <a className="lien" href="#clients">Changer</a>
              </div>
            </>
          ) : <h1>Que <span style={{ whiteSpace: 'nowrap' }}>voulez-vous</span> chiffrer&nbsp;?</h1>}
          <input id="recherche" type="search" placeholder="Net vendeur, notaire, mensualité…" aria-label="Chercher une calculette" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          {!client && <a className="vers-clients" href="#clients">Mes clients</a>}
        </div>
        <Rue onChoix={aller} />
        <nav className="page familles" aria-label="Familles de calculettes">
          {CATEGORIES.filter((c) => affichees.some((o) => o.categorie === c.id)).map((c) => <button key={c.id} type="button" onClick={() => aller(c.id)}>{c.nom}</button>)}
        </nav>
      </header>
      <main className="page">
        {!filtre && <Perimes liste={perimes(marche.releve, jour)} />}
        {client && !filtre && (
          <div className="actions">
            <a className="bouton" href="#presenter">Présenter</a>
            <a className="bouton clair" href="#pdf">Créer le PDF</a>
          </div>
        )}
        {!filtre && (
          <a className="carte vers preparer" href="#rendez-vous">
            <span><b>Préparer un rendez-vous</b><small>Ventes réelles, DPE et risques autour d'une adresse</small></span><Chevron />
          </a>
        )}
        {familles.map((c) => {
          const outils = visibles.filter((o) => o.categorie === c.id)
          return outils.length > 0 && (
            <section key={c.id} id={`famille-${c.id}`} className="famille">
              <h2>{c.nom}<small>{c.phrase}</small></h2>
              {c.id === 'vendeur' && !filtre && (!client || client.projet === 'vendre') && (
                <a className="vers-objections" href="#objections"><span><b>Répondre à une objection</b><small>« Je ne suis pas pressé », « Vos honoraires sont trop chers »…</small></span><Chevron /></a>
              )}
              <div className="tuiles">
                {outils.map((o) => <Tuile key={o.id} outil={o} d={d} prete={!client || estPrete(o, d, saisi)} />)}
              </div>
            </section>
          )
        })}
        {affichees.length === 0 && (
          <div className="vide"><p>Aucune calculette n'est affichée.</p><a className="bouton" href={`#${REGLAGES}`}>Choisir mes calculettes</a></div>
        )}
        {affichees.length > 0 && visibles.length === 0 && (
          <p className="vide">Aucune calculette ne correspond à « {recherche} ». <button type="button" className="lien" onClick={() => setRecherche('')}>Tout afficher</button></p>
        )}
        {affichees.length > 0 && !filtre && (
          <p className="masquees">
            {affichees.length < OUTILS.length && `${pluriel(OUTILS.length - affichees.length, 'calculette')} ${OUTILS.length - affichees.length > 1 ? 'sont masquées' : 'est masquée'}. `}
            <a className="lien" href={`#${REGLAGES}`}>Choisir les calculettes affichées</a>
          </p>
        )}
        <footer>
          <p>Vos chiffres suivent d'une calculette à l'autre et restent sur cet appareil. Seule une adresse que vous cherchez est envoyée à des services publics. {client ? 'Une calculette « à compléter » attend encore des chiffres de ce client.' : 'Au départ, ils correspondent à un exemple.'}</p>
          <p><a className="lien" href="#baremes">Taux et barèmes</a> vérifiés le {VERIFIE_LE}, avec la liste des points à confirmer. Estimations non contractuelles.</p>
        </footer>
      </main>
    </>
  )
}

function Tuile({ outil, d, prete }: { outil: Outil; d: Dossier; prete: boolean }) {
  const r = outil.resultat(d)
  return (
    <a href={`#${outil.id}`} className={`tuile ${outil.categorie}`} style={{ viewTransitionName: `bloc-${outil.id}` }}>
      <h3>{outil.titre}</h3>
      <p>{outil.accroche}</p>
      <span className="apercu">{prete ? <><small>{r.label}</small><b>{r.format(r.valeur)}</b></> : <small>À compléter</small>}</span>
    </a>
  )
}

export function Page({ outil, jour = aujourdhui() }: { outil: Outil; jour?: string }) {
  const { d, modifier, effacer } = useDossier()
  const { client, saisi, marche, base } = useEtat()
  const manque = client ? manquants(outil, d, saisi) : []
  const r = outil.resultat(d)
  const points = incertitudesDe(outil.id, d)
  const bloc = useRef<HTMLElement>(null)
  const [rappel, setRappel] = useState(false)
  const { masquees } = useAffichage()
  const autres = OUTILS.filter((o) => o.id !== outil.id && !masquees.includes(o.id))
  const voisins = autres.filter((o) => o.categorie === outil.categorie)
  const suite = (voisins.length ? voisins : autres).slice(0, 4)

  // Sur mobile, le résultat reste visible en haut pendant que l'on règle les curseurs.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setRappel(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-130px 0px 0px 0px' })
    io.observe(bloc.current!)
    return () => io.disconnect()
  }, [])

  const confirmer = () => modifier(Object.fromEntries(outil.cles.map((c) => [c, d[c]])) as Partial<Dossier>)

  return (
    <div className={`outil ${outil.categorie}`}>
      <div className={`rappel${rappel ? ' visible' : ''}`} aria-hidden="true"><span>{r.label}</span><b><Compteur valeur={r.valeur} format={r.format} /></b></div>
      <header className="page barre">
        <a href="#" aria-label="Retour à l'accueil"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></a>
        <h1>{outil.titre}</h1>
        {client && outil.categorie !== 'activite' ? <a className="vers-fiche" href="#fiche">Fiche</a> : <button type="button" onClick={() => effacer(outil.cles)}>Réinitialiser</button>}
      </header>
      <main className="page plan">
        <section ref={bloc} className="bloc" style={{ viewTransitionName: `bloc-${outil.id}` }} aria-label="Résultat">
          <h2>{r.label}</h2>
          <p className="grand"><Compteur valeur={r.valeur} format={r.format} /></p>
          <p className="phrase">{r.phrase}</p>
          {points.length > 0 && <Pastilles points={points} cible="a-confirmer" />}
          <Perimes resultat liste={perimesPour(outil.sources, d.taux !== base.taux, marche.releve, jour)} />
          {client && manque.length > 0 && <Exemple noms={nomsManquants(client.projet, manque)} onConfirmer={confirmer} />}
          <dl>{r.faits.map((f) => <div key={f.nom}><dt>{f.nom}</dt><dd>{f.valeur}</dd></div>)}</dl>
          {manque.length === 0 && <Partager outil={outil} d={d} />}
        </section>
        <section className="carte visuel"><h2>{outil.titreVisuel}</h2><outil.Visuel /></section>
        <section className="carte champs"><h2>Vos chiffres</h2><outil.Champs /></section>
        <div className="fin">
          {points.length > 0 && <section id="a-confirmer" className="carte"><h2>À confirmer</h2><PointsAConfirmer points={points} /></section>}
          <p className="note">{outil.note} Estimation non contractuelle, barèmes vérifiés le {VERIFIE_LE}.</p>
          <details className="sources">
            <summary>Sources des données</summary>
            <ul>{outil.sources.map((c) => <li key={c}>{SOURCES[c].titre}<Info cle={c} /></li>)}</ul>
          </details>
          <nav aria-label="Autres calculettes">
            {suite.map((o) => <a key={o.id} href={`#${o.id}`} className={o.categorie}>{o.titre}</a>)}
          </nav>
        </div>
      </main>
    </div>
  )
}

/** Prévient que le résultat s'appuie encore sur des chiffres d'exemple. */
const Exemple = ({ noms, onConfirmer }: { noms: string[]; onConfirmer: () => void }) => (
  <div className="exemple">
    <p><b>Exemple, pas encore le chiffre du client.</b> {noms.length > 0 ? `Il manque : ${noms.join(', ').toLowerCase()}.` : 'Réglez les chiffres ci-dessous.'}</p>
    <div>
      {noms.length > 0 && <a href="#fiche">Compléter la fiche</a>}
      <button type="button" onClick={onConfirmer}>Les chiffres affichés sont les bons</button>
    </div>
  </div>
)

export function resume(outil: Outil, d: Dossier) {
  const r = outil.resultat(d)
  return [
    `${outil.titre}`, `${r.label} : ${r.format(r.valeur)}`, r.phrase, '',
    ...r.faits.map((f) => `• ${f.nom} : ${f.valeur}`), '', 'Estimation non contractuelle.',
  ].join('\n')
}

function Partager({ outil, d }: { outil: Outil; d: Dossier }) {
  const [etat, setEtat] = useState<'' | 'Résumé copié' | 'Copie impossible ici'>('')
  const texte = useMemo(() => resume(outil, d), [outil, d])
  useEffect(() => {
    if (!etat) return
    const t = setTimeout(() => setEtat(''), 2200)
    return () => clearTimeout(t)
  }, [etat])
  const partager = async () => {
    // Le partage natif n'est proposé que sur mobile, où il ouvre Messages, WhatsApp ou Mail.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ text: texte })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(texte)
      setEtat('Résumé copié')
    } catch {
      setEtat('Copie impossible ici')
    }
  }
  return <button type="button" className="partager" onClick={partager} aria-live="polite">{etat || (outil.categorie === 'activite' ? 'Partager' : 'Envoyer au client')}</button>
}

const Curseurs = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="3" /><circle cx="8" cy="17" r="3" />
  </svg>
)

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M3 14L16 3l13 11v15H3z" fill="currentColor" />
    <path d="M10 16h12M10 22h12" stroke="var(--ciel)" strokeWidth="3" strokeLinecap="round" />
  </svg>
)
