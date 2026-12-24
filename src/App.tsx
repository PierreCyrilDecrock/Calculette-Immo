import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { VERIFIE_LE } from './calc/baremes'
import { SOURCES } from './calc/sources'
import { DEFAUT, DossierContexte, useDossier, useDossierRacine, type Dossier } from './dossier'
import { Rue } from './Rue'
import { OUTILS } from './tools'
import { CATEGORIES, type Categorie, type Outil } from './tools/type'
import { mouvementReduit } from './ui/anime'
import { Compteur } from './ui/champs'
import { Info } from './ui/Info'

const outilCourant = () => OUTILS.find((o) => o.id === location.hash.slice(1)) ?? null

/** Change d'écran avec une transition fluide quand le navigateur le permet. */
function transition(maj: () => void) {
  if (!document.startViewTransition || mouvementReduit()) return maj()
  document.startViewTransition(() => flushSync(maj))
}

export function App() {
  const racine = useDossierRacine()
  const [outil, setOutil] = useState(outilCourant)
  const defilement = useRef(0)

  useEffect(() => {
    const suivre = () => {
      const suivant = outilCourant()
      transition(() => {
        setOutil((avant) => {
          if (!avant && suivant) defilement.current = scrollY
          return suivant
        })
      })
    }
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  // L'accueil retrouve sa position ; une calculette s'ouvre toujours en haut.
  useEffect(() => {
    scrollTo({ top: outil ? 0 : defilement.current, behavior: 'instant' })
    document.title = outil ? `${outil.titre} · Calculette Immo` : 'Calculette Immo'
  }, [outil])

  return (
    <DossierContexte.Provider value={racine}>
      {outil ? <Page key={outil.id} outil={outil} /> : <Accueil />}
    </DossierContexte.Provider>
  )
}

const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Accueil() {
  const { d } = useDossier()
  const [recherche, setRecherche] = useState('')
  const filtre = sansAccent(recherche.trim())
  const visibles = OUTILS.filter((o) => sansAccent(`${o.titre} ${o.accroche}`).includes(filtre))
  const aller = useCallback((c: Categorie) => {
    setRecherche('')
    requestAnimationFrame(() =>
      document.getElementById(`famille-${c}`)?.scrollIntoView({ behavior: mouvementReduit() ? 'auto' : 'smooth' }))
  }, [])

  return (
    <>
      <header className="ciel">
        <div className="page">
          <p className="marque"><Logo />Calculette Immo</p>
          <h1>Que <span style={{ whiteSpace: 'nowrap' }}>voulez-vous</span> chiffrer&nbsp;?</h1>
          <input id="recherche" type="search" placeholder="Net vendeur, notaire, mensualité…" aria-label="Chercher une calculette" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        </div>
        <Rue onChoix={aller} />
        <nav className="page familles" aria-label="Familles de calculettes">
          {CATEGORIES.map((c) => <button key={c.id} type="button" onClick={() => aller(c.id)}>{c.nom}</button>)}
        </nav>
      </header>
      <main className="page">
        {CATEGORIES.map((c) => {
          const outils = visibles.filter((o) => o.categorie === c.id)
          return outils.length > 0 && (
            <section key={c.id} id={`famille-${c.id}`} className="famille">
              <h2>{c.nom}<small>{c.phrase}</small></h2>
              <div className="tuiles">
                {outils.map((o) => <Tuile key={o.id} outil={o} d={d} />)}
              </div>
            </section>
          )
        })}
        {visibles.length === 0 && (
          <p className="vide">Aucune calculette ne correspond à « {recherche} ». <button type="button" className="lien" onClick={() => setRecherche('')}>Tout afficher</button></p>
        )}
        <footer>
          <p>Vos chiffres suivent d'une calculette à l'autre et restent sur cet appareil. Au départ, ils correspondent à un exemple.</p>
          <p>Taux et barèmes vérifiés le {VERIFIE_LE}. Estimations non contractuelles.</p>
        </footer>
      </main>
    </>
  )
}

function Tuile({ outil, d }: { outil: Outil; d: Dossier }) {
  const r = outil.resultat(d)
  return (
    <a href={`#${outil.id}`} className={`tuile ${outil.categorie}`} style={{ viewTransitionName: `bloc-${outil.id}` }}>
      <h3>{outil.titre}</h3>
      <p>{outil.accroche}</p>
      <span className="apercu"><small>{r.label}</small><b>{r.format(r.valeur)}</b></span>
    </a>
  )
}

export function Page({ outil }: { outil: Outil }) {
  const { d, modifier } = useDossier()
  const r = outil.resultat(d)
  const bloc = useRef<HTMLElement>(null)
  const [rappel, setRappel] = useState(false)
  const voisins = OUTILS.filter((o) => o.id !== outil.id && o.categorie === outil.categorie)
  const suite = (voisins.length ? voisins : OUTILS.filter((o) => o.id !== outil.id)).slice(0, 4)

  // Sur mobile, le résultat reste visible en haut pendant que l'on règle les curseurs.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setRappel(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-130px 0px 0px 0px' })
    io.observe(bloc.current!)
    return () => io.disconnect()
  }, [])

  const reinitialiser = () => modifier(Object.fromEntries(outil.cles.map((c) => [c, DEFAUT[c]])) as Partial<Dossier>)

  return (
    <div className={`outil ${outil.categorie}`}>
      <div className={`rappel${rappel ? ' visible' : ''}`} aria-hidden="true"><span>{r.label}</span><b><Compteur valeur={r.valeur} format={r.format} /></b></div>
      <header className="page barre">
        <a href="#" aria-label="Retour à l'accueil"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></a>
        <h1>{outil.titre}</h1>
        <button type="button" onClick={reinitialiser}>Réinitialiser</button>
      </header>
      <main className="page plan">
        <section ref={bloc} className="bloc" style={{ viewTransitionName: `bloc-${outil.id}` }} aria-label="Résultat">
          <h2>{r.label}</h2>
          <p className="grand"><Compteur valeur={r.valeur} format={r.format} /></p>
          <p className="phrase">{r.phrase}</p>
          <dl>{r.faits.map((f) => <div key={f.nom}><dt>{f.nom}</dt><dd>{f.valeur}</dd></div>)}</dl>
          <Partager outil={outil} d={d} />
        </section>
        <section className="carte visuel"><h2>{outil.titreVisuel}</h2><outil.Visuel /></section>
        <section className="carte champs"><h2>Vos chiffres</h2><outil.Champs /></section>
        <div className="fin">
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

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M3 14L16 3l13 11v15H3z" fill="currentColor" />
    <path d="M10 16h12M10 22h12" stroke="var(--ciel)" strokeWidth="3" strokeLinecap="round" />
  </svg>
)
