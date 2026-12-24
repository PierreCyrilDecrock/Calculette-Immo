import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { CleSource } from '../calc/sources'
import { nombre } from '../format'
import { useAnime } from './anime'
import { Info } from './Info'

export function Compteur({ valeur, format }: { valeur: number; format: (n: number) => string }) {
  const [v] = useAnime([valeur])
  return (
    <>
      <span aria-hidden="true">{format(v)}</span>
      <span className="sr">{format(valeur)}</span>
    </>
  )
}

interface CurseurProps {
  label: string
  valeur: number
  onChange: (n: number) => void
  min: number
  max: number
  pas: number
  unite?: string
  /** Plafond de saisie au clavier, au-delà du curseur. */
  limite?: number
  aide?: ReactNode
  info?: CleSource
  /** Rien n'a encore été saisi : on n'affiche pas la valeur de départ. */
  vide?: boolean
}

/** Bouton plus ou moins : un appui avance d'un pas, un appui prolongé fait défiler. */
export function Pas({ sens, label, onPas, disabled }: { sens: 1 | -1; label: string; onPas: () => void; disabled: boolean }) {
  const action = useRef(onPas)
  const minuteur = useRef(0)
  const repete = useRef(false)
  useEffect(() => {
    action.current = onPas
  })
  const arreter = () => clearTimeout(minuteur.current)
  useEffect(() => arreter, [])
  useEffect(() => {
    if (disabled) arreter()
  }, [disabled])
  const defiler = () => {
    repete.current = true
    action.current()
    minuteur.current = window.setTimeout(defiler, 90)
  }
  return (
    <button
      type="button" className="pas" aria-label={label} disabled={disabled}
      onPointerDown={(e) => {
        // Le bouton garde l'appui même si la page bouge sous le doigt.
        e.currentTarget.setPointerCapture(e.pointerId)
        repete.current = false
        arreter()
        minuteur.current = window.setTimeout(defiler, 450)
      }}
      onPointerUp={arreter} onPointerCancel={arreter} onLostPointerCapture={arreter}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // Le clic qui termine un appui prolongé ne compte pas.
        if (!repete.current) onPas()
        repete.current = false
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={sens > 0 ? 'M4 10h12M10 4v12' : 'M4 10h12'} /></svg>
    </button>
  )
}

export function Curseur({ label, valeur, onChange, min, max, pas, unite = '€', limite = max, aide, info, vide }: CurseurProps) {
  const id = useId()
  const [brouillon, setBrouillon] = useState<string | null>(null)
  const position = vide ? 0 : ((Math.min(max, Math.max(min, valeur)) - min) / (max - min)) * 100
  const borne = (n: number) => Math.min(limite, Math.max(min, n))

  const saisir = (texte: string) => {
    setBrouillon(texte)
    const n = Number(texte.replace(/\s/g, '').replace(',', '.'))
    if (texte.trim() !== '' && Number.isFinite(n) && n >= min && n <= limite) onChange(n)
  }
  const valider = () => {
    if (brouillon !== null) {
      const n = Number(brouillon.replace(/\s/g, '').replace(',', '.'))
      if (brouillon.trim() !== '' && Number.isFinite(n)) onChange(borne(n))
    }
    setBrouillon(null)
  }
  // Arrondi à 6 décimales : 3,85 + 0,05 doit donner 3,9.
  const avancer = (sens: 1 | -1) => onChange(borne(Math.round((valeur + sens * pas) * 1e6) / 1e6))
  const nomPas = `${nombre(pas)} ${unite}`.trim()
  const arrondi = Math.abs(valeur) >= 1000 ? Math.round(valeur) : Math.round(valeur * 100) / 100

  return (
    <div className="champ">
      <div className="champ-tete">
        <span className="intitule"><label htmlFor={id}>{label}</label>{info && <Info cle={info} />}</span>
        <span className="saisie">
          <input
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : 'decimal'}
            autoComplete="off"
            value={brouillon ?? (vide ? '' : nombre(arrondi))}
            placeholder={vide ? 'À saisir' : undefined}
            size={vide ? 7 : Math.max(2, (brouillon ?? nombre(arrondi)).length)}
            onFocus={(e) => {
              // Le texte brut doit être en place et sélectionné avant la première frappe,
              // sinon elle s'ajoute à l'ancienne valeur au lieu de la remplacer.
              const champ = e.currentTarget
              const brut = vide ? '' : String(arrondi).replace('.', ',')
              flushSync(() => setBrouillon(brut))
              champ.select()
              // Safari sur iPhone annule la sélection en fin d'appui : on la repose si rien n'a été saisi.
              requestAnimationFrame(() => champ.value === brut && document.activeElement === champ && champ.select())
            }}
            onChange={(e) => saisir(e.target.value)}
            onBlur={valider}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <span aria-hidden="true">{unite}</span>
        </span>
      </div>
      <div className="reglage">
      <Pas sens={-1} label={`${label} : moins ${nomPas}`} disabled={valeur <= min} onPas={() => avancer(-1)} />
      <input
        type="range"
        aria-label={`${label}, curseur`}
        aria-valuetext={vide ? 'À saisir' : `${nombre(arrondi)} ${unite}`}
        min={min}
        max={max}
        step={pas}
        value={vide ? min : valeur}
        style={{ '--p': `${position}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <Pas sens={1} label={`${label} : plus ${nomPas}`} disabled={valeur >= limite} onPas={() => avancer(1)} />
      </div>
      {aide && <p className="aide">{aide}</p>}
    </div>
  )
}

export function Choix<T extends string | number>({ label, valeur, options, onChange, info }: {
  info?: CleSource
  label: string
  valeur: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  const nom = useId()
  const rang = options.findIndex(([v]) => v === valeur)
  return (
    <fieldset className="champ">
      <legend>{label}{info && <Info cle={info} />}</legend>
      <div className={rang < 0 ? 'choix aucun' : 'choix'} style={{ '--n': options.length, '--i': rang } as CSSProperties}>
        {options.map(([v, texte]) => (
          <label key={v}>
            <input type="radio" name={nom} checked={v === valeur} onChange={() => onChange(v)} />
            <span>{texte}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Bascule({ label, aide, valeur, onChange, disabled, info }: {
  info?: CleSource
  label: string
  aide?: string
  valeur: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className={`bascule${disabled ? ' inactif' : ''}`}>
      <span>
        <span className="intitule"><label htmlFor={id}>{label}</label>{info && <Info cle={info} />}</span>
        {aide && <small>{aide}</small>}
      </span>
      <input id={id} type="checkbox" role="switch" checked={valeur} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </div>
  )
}

export function Liste({ label, valeur, options, onChange, aide, info }: {
  info?: CleSource
  label: string
  valeur: string
  options: [string, string][]
  onChange: (v: string) => void
  aide?: ReactNode
}) {
  const id = useId()
  return (
    <div className="champ">
      <span className="intitule"><label htmlFor={id}>{label}</label>{info && <Info cle={info} />}</span>
      <select id={id} value={valeur} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>{t}</option>
        ))}
      </select>
      {aide && <p className="aide">{aide}</p>}
    </div>
  )
}

/** Réglages secondaires, repliés pour garder l'écran simple. */
export const Plus = ({ titre = 'Affiner', children }: { titre?: string; children: ReactNode }) => (
  <details className="plus">
    <summary>{titre}</summary>
    <div>{children}</div>
  </details>
)
