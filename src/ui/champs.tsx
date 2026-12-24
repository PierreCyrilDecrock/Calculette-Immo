import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { nombre } from '../format'
import { useAnime } from './anime'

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
}

export function Curseur({ label, valeur, onChange, min, max, pas, unite = '€', limite = max, aide }: CurseurProps) {
  const id = useId()
  const [brouillon, setBrouillon] = useState<string | null>(null)
  const position = ((Math.min(max, Math.max(min, valeur)) - min) / (max - min)) * 100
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
  const arrondi = Math.abs(valeur) >= 1000 ? Math.round(valeur) : Math.round(valeur * 100) / 100

  return (
    <div className="champ">
      <div className="champ-tete">
        <label htmlFor={id}>{label}</label>
        <span className="saisie">
          <input
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : 'decimal'}
            autoComplete="off"
            value={brouillon ?? nombre(arrondi)}
            size={Math.max(2, (brouillon ?? nombre(arrondi)).length)}
            onFocus={(e) => {
              // Le texte brut doit être en place et sélectionné avant la première frappe,
              // sinon elle s'ajoute à l'ancienne valeur au lieu de la remplacer.
              const champ = e.currentTarget
              const brut = String(arrondi).replace('.', ',')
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
      <input
        type="range"
        aria-label={`${label}, curseur`}
        aria-valuetext={`${nombre(arrondi)} ${unite}`}
        min={min}
        max={max}
        step={pas}
        value={valeur}
        style={{ '--p': `${position}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {aide && <p className="aide">{aide}</p>}
    </div>
  )
}

export function Choix<T extends string | number>({ label, valeur, options, onChange }: {
  label: string
  valeur: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  const nom = useId()
  const rang = Math.max(0, options.findIndex(([v]) => v === valeur))
  return (
    <fieldset className="champ">
      <legend>{label}</legend>
      <div className="choix" style={{ '--n': options.length, '--i': rang } as CSSProperties}>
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

export function Bascule({ label, aide, valeur, onChange, disabled }: {
  label: string
  aide?: string
  valeur: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className={`bascule${disabled ? ' inactif' : ''}`}>
      <span>
        {label}
        {aide && <small>{aide}</small>}
      </span>
      <input type="checkbox" role="switch" checked={valeur} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function Liste({ label, valeur, options, onChange, aide }: {
  label: string
  valeur: string
  options: [string, string][]
  onChange: (v: string) => void
  aide?: ReactNode
}) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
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
