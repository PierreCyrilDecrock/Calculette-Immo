import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ecrans, placer, type Ecran, type Part } from '../bilan'
import { VERIFIE_LE } from '../calc/baremes'
import { nomClient } from '../donnees'
import { useDossier } from '../dossier'
import { useEtat } from '../etat'
import { FAMILLE } from '../fiche'
import { eur } from '../format'
import { MaisonAVendre } from '../Rue'
import { Barre, SansClient } from './Barre'

export function Presentation() {
  const { client, saisi } = useEtat()
  const { d } = useDossier()
  const liste = useMemo(() => (client ? ecrans(client.projet, d, saisi) : []), [client, d, saisi])
  const [rang, setRang] = useState(0)
  const depart = useRef<{ x: number; y: number } | null>(null)
  const aller = (sens: number) => setRang((r) => Math.max(0, Math.min(liste.length - 1, r + sens)))

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      // Sur un curseur, les flèches règlent la valeur.
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setRang((r) => Math.min(liste.length - 1, r + 1))
      if (e.key === 'ArrowLeft') setRang((r) => Math.max(0, r - 1))
      if (e.key === 'Escape') location.hash = ''
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [liste.length])

  if (!client) return <><Barre titre="Présentation" retour="#" vers="Retour à l'accueil" /><SansClient /></>
  if (!liste.length)
    return (
      <>
        <Barre titre="Présentation" retour="#" vers="Retour à l'accueil" />
        <main className="page vide"><p>Il manque des chiffres pour préparer la présentation.</p><a className="bouton" href="#fiche">Compléter la fiche</a></main>
      </>
    )

  const e = liste[Math.min(rang, liste.length - 1)]
  return (
    <div
      className={`presentation ${e.genre} ${FAMILLE[client.projet]}`}
      onPointerDown={(ev) => { depart.current = (ev.target as HTMLElement).tagName === 'INPUT' ? null : { x: ev.clientX, y: ev.clientY } }}
      onPointerUp={(ev) => {
        const s = depart.current
        depart.current = null
        if (!s) return
        const dx = ev.clientX - s.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(ev.clientY - s.y)) aller(dx < 0 ? 1 : -1)
      }}
    >
      <header>
        <span>{nomClient(client)}</span>
        <a href="#" aria-label="Quitter la présentation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></a>
      </header>
      <main key={rang}>
        {e.genre === 'chiffre' && <Chiffre e={e} />}
        {e.genre === 'pile' && <Pile e={e} />}
        {e.genre === 'glisse' && <Glisse e={e} />}
      </main>
      <footer>
        <nav aria-label="Écrans de la présentation">
          <button type="button" aria-label="Précédent" disabled={rang === 0} onClick={() => aller(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <span aria-label={`Écran ${rang + 1} sur ${liste.length}`} role="img">{liste.map((_, i) => <i key={i} className={i === rang ? 'ici' : undefined} />)}</span>
          <button type="button" aria-label="Suivant" disabled={rang === liste.length - 1} onClick={() => aller(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </nav>
        <p>Estimation non contractuelle<br />Barèmes vérifiés le {VERIFIE_LE}</p>
      </footer>
    </div>
  )
}

/** Le montant occupe la largeur, quel que soit son nombre de chiffres. */
const Montant = ({ children }: { children: string }) => <p className="montant" style={{ '--c': children.length } as CSSProperties}>{children}</p>

const Chiffre = ({ e }: { e: Ecran & { genre: 'chiffre' } }) => (
  <>
    <h1>{e.titre}</h1>
    <Montant>{e.valeur}</Montant>
    <p className="suite">{e.suite}</p>
    <MaisonAVendre panneau={e.suite.includes('vente')} />
  </>
)

const HAUTEUR = 500
const TEINTES = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)']
export const grande = (p: Part, total: number) => p.valeur / total > 0.15

function Pile({ e }: { e: Ecran & { genre: 'pile' } }) {
  let cumul = 0
  let gris = 0
  const parts = e.parts.map((p) => {
    const h = (p.valeur / e.total) * HAUTEUR
    const haut = cumul
    cumul += h
    return { ...p, h, haut, grande: grande(p, e.total), couleur: p.pourVous ? 'var(--accent)' : TEINTES[Math.min(gris++, 3)] }
  })
  const hauteurs = parts.map((p) => (p.grande ? 66 : 34))
  const y = placer(parts.map((p) => p.haut + p.h / 2), hauteurs, HAUTEUR)
  return (
    <>
      <h1>{e.titre}</h1>
      <svg viewBox={`0 0 342 ${HAUTEUR}`} role="img" aria-label={parts.map((p) => `${p.nom} : ${eur(p.valeur)}`).join(', ')}>
        <clipPath id="arrondi"><rect width="104" height={HAUTEUR} rx="18" /></clipPath>
        <g clipPath="url(#arrondi)">{parts.map((p) => <rect key={p.nom} y={p.haut} width="104" height={Math.max(1.5, p.h - 2)} fill={p.couleur} />)}</g>
        {parts.map((p, i) => {
          const milieu = y[i] + hauteurs[i] / 2
          return (
            <g key={p.nom}>
              <path d={`M108 ${p.haut + p.h / 2}L128 ${milieu}`} className="trait" />
              {p.grande
                ? <><text x="136" y={milieu - 9} className="nom-part">{p.nom}</text><text x="136" y={milieu + 23} className="gros">{eur(p.valeur)}</text></>
                : <><text x="136" y={milieu + 5} className="nom-part">{p.nom}</text><text x="342" y={milieu + 5} textAnchor="end" className="petit">{eur(p.valeur)}</text></>}
            </g>
          )
        })}
      </svg>
    </>
  )
}

function Glisse({ e }: { e: Ecran & { genre: 'glisse' } }) {
  const [n, setN] = useState(e.depart)
  const barres = useMemo(() => Array.from({ length: e.max - e.min + 1 }, (_, i) => ({ n: e.min + i, h: e.calcul(e.min + i).hauteur })), [e])
  const haut = Math.max(...barres.map((b) => b.h)) || 1
  const r = e.calcul(n)
  return (
    <>
      <h1>{r.titre}</h1>
      <Montant>{r.valeur}</Montant>
      <p className="suite">{r.suite}</p>
      <div className="barres" aria-hidden="true">{barres.map((b) => <i key={b.n} className={b.n <= n ? 'atteint' : undefined} style={{ height: `${(b.h / haut) * 100}%` }} />)}</div>
      <label htmlFor="glisse">{e.reglage} : faites glisser</label>
      <input
        id="glisse" type="range" min={e.min} max={e.max} step="1" value={n} aria-valuetext={`${n} ${e.unite}`} onChange={(ev) => setN(Number(ev.target.value))}
        style={{ '--p': `${((n - e.min) / (e.max - e.min)) * 100}%` } as CSSProperties}
      />
      <p className="precision">{e.aide}</p>
    </>
  )
}
