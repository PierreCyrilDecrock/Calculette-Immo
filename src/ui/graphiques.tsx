import { useState, type PointerEvent, type ReactNode } from 'react'
import { eur, eurCourt } from '../format'
import { useAnime, useLargeur } from './anime'

const H = 236
const HAUT = 30
const BAS = 28
const GAUCHE = 54

/** Graduations rondes, de zéro (ou d'une borne négative) au maximum. */
function graduations(min: number, max: number) {
  const etendue = max - min || 1
  const brut = etendue / 4
  const puissance = 10 ** Math.floor(Math.log10(brut))
  const pas = [1, 2, 2.5, 5, 10].map((k) => k * puissance).find((p) => p >= brut)!
  const liste: number[] = []
  for (let v = Math.floor(min / pas) * pas; v < max + pas * 0.999; v += pas) liste.push(Math.round(v * 100) / 100)
  return liste
}

type Format = (n: number) => string

function Axe({ ticks, y, largeur, format = eurCourt }: { ticks: number[]; y: (v: number) => number; largeur: number; format?: Format }) {
  return (
    <g className="axe">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={GAUCHE} x2={largeur} y1={y(t)} y2={y(t)} className={t === 0 ? 'zero' : undefined} />
          <text x={GAUCHE - 8} y={y(t) + 4} textAnchor="end">{format(t)}</text>
        </g>
      ))}
    </g>
  )
}

export function Tableau({ entetes, lignes }: { entetes: string[]; lignes: string[][] }) {
  return (
    <details className="tableau">
      <summary>Voir les chiffres</summary>
      <div className="defile">
        <table>
          <thead><tr>{entetes.map((e) => <th key={e} scope="col">{e}</th>)}</tr></thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l[0]}>{l.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function Legende({ series }: { series: { nom: string; couleur: string }[] }) {
  return (
    <ul className="legende">
      {series.map((s) => <li key={s.nom}><i style={{ background: s.couleur }} />{s.nom}</li>)}
    </ul>
  )
}

function Bulle({ x, largeur, children }: { x: number; largeur: number; children: ReactNode }) {
  return (
    <div className="bulle" style={{ left: Math.min(largeur - 74, Math.max(GAUCHE + 30, x)) }}>{children}</div>
  )
}

/** Courbe que l'on peut parcourir du doigt ; un appui y déplace le repère. */
export function Courbe({ points, repere, nomX, onRepere, description }: {
  points: number[]
  repere: number
  nomX: (i: number) => string
  onRepere?: (i: number) => void
  description: string
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>()
  const [survol, setSurvol] = useState<number | null>(null)
  const v = useAnime(points, true)
  const [rx] = useAnime([repere])
  const ticks = graduations(Math.min(0, ...points), Math.max(1, ...points))
  const [bas, haut] = useAnime([ticks[0], ticks.at(-1)!])
  const dernier = points.length - 1
  const x = (i: number) => GAUCHE + 6 + (i / dernier) * Math.max(0, largeur - GAUCHE - 16)
  const y = (n: number) => HAUT + (1 - (n - bas) / (haut - bas || 1)) * (H - HAUT - BAS)
  const trace = v.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join('')
  const aX = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left - GAUCHE - 6) / (largeur - GAUCHE - 16)) * dernier)
    return Math.min(dernier, Math.max(0, i))
  }
  const suivre = (e: PointerEvent) => {
    const i = aX(e)
    setSurvol(i)
    if (onRepere && e.buttons) onRepere(i)
  }
  const i0 = Math.min(dernier - 1, Math.max(0, Math.floor(rx)))
  const yRepere = y(v[i0] + (v[i0 + 1] - v[i0]) * (rx - i0))
  const actif = survol ?? repere

  return (
    <div
      ref={ref}
      className="graphe"
      role="img"
      aria-label={description}
      onPointerDown={suivre}
      onPointerMove={suivre}
      onPointerLeave={() => setSurvol(null)}
      onPointerUp={(e) => e.pointerType !== 'mouse' && setSurvol(null)}
      onPointerCancel={() => setSurvol(null)}
    >
      {largeur > 0 && (
        <svg width={largeur} height={H}>
          <Axe ticks={ticks} y={y} largeur={largeur} />
          <path d={`${trace}L${x(dernier)} ${y(Math.max(0, bas))}L${x(0)} ${y(Math.max(0, bas))}Z`} className="aire" />
          <path d={trace} className="ligne" />
          <line x1={x(survol ?? rx)} x2={x(survol ?? rx)} y1={HAUT - 6} y2={H - BAS} className="fil" />
          <circle cx={x(rx)} cy={yRepere} r={8} className="point" />
          {survol !== null && survol !== repere && <circle cx={x(survol)} cy={y(v[survol])} r={5} className="point" />}
          <g className="axe">
            <text x={x(0)} y={H - 6}>{nomX(0)}</text>
            <text x={x(dernier)} y={H - 6} textAnchor="end">{nomX(dernier)}</text>
          </g>
        </svg>
      )}
      <Bulle x={x(actif)} largeur={largeur}><b>{eur(points[actif])}</b> {nomX(actif)}</Bulle>
    </div>
  )
}

/** Colonnes, simples ou empilées. */
export function Colonnes({ donnees, series, actif, onActif, etiquettes, description, format }: {
  /** Remplace l'affichage en euros. */
  format?: Format
  donnees: { nom: string; valeurs: number[] }[]
  series: { nom: string; couleur: string }[]
  actif?: number
  onActif?: (i: number) => void
  /** Affiche la valeur au sommet de chaque colonne. */
  etiquettes?: boolean
  description: string
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>()
  const [survol, setSurvol] = useState<number | null>(null)
  const plat = useAnime(donnees.flatMap((d) => d.valeurs), true)
  const totaux = donnees.map((d) => d.valeurs.reduce((a, b) => a + b, 0))
  const ticks = graduations(0, Math.max(1, ...totaux))
  const [haut] = useAnime([ticks.at(-1)!])
  const y = (n: number) => HAUT + (1 - n / haut) * (H - HAUT - BAS)
  const bande = Math.max(0, largeur - GAUCHE) / donnees.length
  const epaisseur = Math.min(etiquettes ? 44 : 24, bande * 0.72)
  const saut = Math.ceil(30 / Math.max(1, bande))
  const n = series.length
  // Sur un petit écran, les noms rétrécissent plutôt que de se chevaucher (un caractère fait environ 0,55 fois la taille du texte).
  const tailleNom = Math.min(13, Math.max(10, (bande * saut - 4) / (0.55 * Math.max(...donnees.map((d) => d.nom.length)))))

  return (
    <div ref={ref} className="graphe" role="img" aria-label={description} onPointerLeave={() => setSurvol(null)}>
      {largeur > 0 && (
        <svg width={largeur} height={H}>
          <Axe ticks={ticks} y={y} largeur={largeur} format={format} />
          {donnees.map((d, i) => {
            const cx = GAUCHE + bande * (i + 0.5)
            const estompe = survol !== null ? survol !== i : actif !== undefined && actif !== i
            let base = 0
            return (
              <g key={d.nom} className={`colonne${estompe ? ' estompe' : ''}`}>
                {series.map((s, k) => {
                  const val = Math.max(0, plat[i * n + k])
                  const y1 = y(base)
                  base += val
                  const y0 = y(base)
                  const h = Math.max(0, y1 - y0 - (k ? 2 : 0))
                  const r = k === n - 1 ? Math.min(4, h, epaisseur / 2) : 0
                  const g = cx - epaisseur / 2
                  const dr = cx + epaisseur / 2
                  return h > 0.3 && (
                    <path key={s.nom} fill={s.couleur} d={`M${g} ${y0 + h}V${y0 + r}Q${g} ${y0} ${g + r} ${y0}H${dr - r}Q${dr} ${y0} ${dr} ${y0 + r}V${y0 + h}Z`} />
                  )
                })}
                {etiquettes && <text x={cx} y={y(base) - 8} textAnchor="middle" className="etiquette">{(format ?? eurCourt)(totaux[i])}</text>}
                {i % saut === 0 && <text x={cx} y={H - 6} textAnchor="middle" className="nom" style={{ fontSize: tailleNom }}>{d.nom}</text>}
                <rect
                  x={GAUCHE + bande * i} y={0} width={bande} height={H} fill="transparent"
                  style={{ cursor: onActif ? 'pointer' : undefined }}
                  onPointerEnter={() => setSurvol(i)}
                  onPointerDown={() => setSurvol(i)}
                  onClick={() => onActif?.(i)}
                />
              </g>
            )
          })}
        </svg>
      )}
      {!etiquettes && survol !== null && (
        <Bulle x={GAUCHE + bande * (survol + 0.5)} largeur={largeur}>
          {series.map((s, k) => <span key={s.nom}><i style={{ background: s.couleur }} />{s.nom} <b>{(format ?? eur)(donnees[survol].valeurs[k])}</b></span>)}
        </Bulle>
      )}
    </div>
  )
}

export interface Etape { nom: string; valeur: number; type: 'total' | 'plus' | 'moins' }

/** Cascade horizontale : chaque ligne repart là où la précédente s'arrête. */
export function Cascade({ etapes, format = eur }: { etapes: Etape[]; format?: Format }) {
  const v = useAnime(etapes.map((e) => e.valeur), true)
  let cumul = 0
  const barres = etapes.map((e, i) => {
    const debut = e.type === 'total' ? 0 : cumul
    cumul = e.type === 'total' ? v[i] : cumul + (e.type === 'plus' ? v[i] : -v[i])
    return { ...e, a: Math.min(debut, cumul), b: Math.max(debut, cumul) }
  })
  const min = Math.min(0, ...barres.map((b) => b.a))
  const etendue = Math.max(1, ...barres.map((b) => b.b)) - min || 1
  return (
    <ol className="cascade">
      {barres.map((b) => (
        <li key={b.nom} className={b.type}>
          <span>{b.nom}</span>
          <b>{b.type === 'moins' && b.valeur > 0.5 ? '−\u00a0' : ''}{format(b.valeur)}</b>
          <div className="piste">
            <i style={{ left: `${((b.a - min) / etendue) * 100}%`, width: `${((b.b - b.a) / etendue) * 100}%` }} />
            {min < -0.5 && <em style={{ left: `${(-min / etendue) * 100}%` }} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Anneau de répartition, avec un chiffre au centre. */
export function Anneau({ parts, centre, sousCentre }: {
  parts: { nom: string; valeur: number; couleur: string; info?: ReactNode }[]
  centre: string
  sousCentre: string
}) {
  const [survol, setSurvol] = useState<number | null>(null)
  const v = useAnime(parts.map((p) => Math.max(0, p.valeur)), true)
  const total = v.reduce((a, b) => a + b, 0) || 1
  const reel = parts.reduce((a, p) => a + Math.max(0, p.valeur), 0) || 1
  const R = 84
  const C = 2 * Math.PI * R
  let angle = 0
  return (
    <div className="anneau">
      <div>
        <svg viewBox="0 0 208 208" aria-hidden="true">
          <circle cx="104" cy="104" r={R} className="fond" />
          {parts.map((p, i) => {
            const part = v[i] / total
            const debut = angle
            angle += part
            const longueur = Math.max(0, part * C - 3)
            return part > 0.002 && (
              <circle
                key={p.nom} cx="104" cy="104" r={R} stroke={p.couleur} strokeWidth={survol === i ? 34 : 28}
                strokeDasharray={`${longueur} ${C}`} strokeDashoffset={-debut * C} transform="rotate(-90 104 104)"
                onPointerEnter={() => setSurvol(i)} onPointerLeave={() => setSurvol(null)}
              />
            )
          })}
        </svg>
        <p><b>{survol === null ? centre : eur(parts[survol].valeur)}</b><span>{survol === null ? sousCentre : parts[survol].nom}</span></p>
      </div>
      <ul>
        {parts.map((p, i) => (
          <li key={p.nom} onPointerEnter={() => setSurvol(i)} onPointerLeave={() => setSurvol(null)}>
            <i style={{ background: p.couleur }} />
            <span>{p.nom}{p.info}<small>{Math.round((Math.max(0, p.valeur) / reel) * 100)}&nbsp;%</small></span>
            <b>{eur(p.valeur)}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Jauge horizontale avec une limite. */
export function Jauge({ valeur, limite, max, nom, texte, info }: { valeur: number; limite: number; max: number; nom: string; texte: string; info?: ReactNode }) {
  const [v] = useAnime([valeur], true)
  return (
    <div className="jauge">
      <div className="jauge-tete"><span>{nom}{info}</span><b>{texte}</b></div>
      <div>
        <i style={{ width: `${Math.min(100, (v / max) * 100)}%` }} />
        <em style={{ left: `${(limite / max) * 100}%` }} />
      </div>
      <small style={{ left: `${(limite / max) * 100}%` }}>Limite {limite}&nbsp;%</small>
    </div>
  )
}
