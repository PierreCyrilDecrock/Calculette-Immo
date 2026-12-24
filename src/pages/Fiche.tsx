import { useId, useState } from 'react'
import { essentiel } from '../bilan'
import type { Projet } from '../donnees'
import { useDossier } from '../dossier'
import { useEtat } from '../etat'
import { estConnu, estPrete, FAMILLE, visibles, type Champ } from '../fiche'
import { nombre, pluriel } from '../format'
import { OUTILS } from '../tools'
import { Bascule, Choix, Curseur } from '../ui/champs'
import { Info } from '../ui/Info'
import { Barre, SansClient } from './Barre'

const lireNombre = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/\s/g, '').replace(',', '.')))

export function Fiche() {
  const { client, saisi, majClient, changerProjet, enregistre } = useEtat()
  const { d } = useDossier()
  if (!client) return <><Barre titre="Fiche client" retour="#clients" vers="Retour aux clients" /><SansClient /></>
  const { projet } = client
  const outils = OUTILS.filter((o) => o.categorie === FAMILLE[projet])
  const pretes = outils.filter((o) => estPrete(o, d, saisi)).length
  const r = essentiel(projet, d, saisi)
  return (
    <div className={`fiche ${FAMILLE[projet]}`}>
      <Barre titre="Fiche client" retour="#clients" vers="Retour aux clients"><small>{enregistre ? 'Enregistrée' : 'Non enregistrée'}</small></Barre>
      <main className="page">
        <section className="bloc" aria-label="Le client">
          <Texte label="Nom" valeur={client.nom} onChange={(nom) => majClient({ nom })} indice="Claire et Julien Martin" />
          <Texte label="Téléphone" type="tel" valeur={client.telephone} onChange={(telephone) => majClient({ telephone })} />
          <Texte label="E-mail" type="email" valeur={client.email} onChange={(email) => majClient({ email })} />
          <Choix<Projet> label="Leur projet" valeur={projet} onChange={changerProjet} options={[['vendre', 'Vendre'], ['acheter', 'Acheter'], ['investir', 'Investir']]} />
        </section>
        {visibles(projet, d).map((s) => (
          <section key={s.titre} className="carte">
            <h2>{s.titre}</h2>
            {s.champs.map((c) => <Ligne key={`${projet}-${c.cle}`} champ={c} />)}
          </section>
        ))}
      </main>
      <footer>
        <div className="page">
          <span aria-live="polite"><small>{r ? r.titre : `${pluriel(pretes, 'calculette')} sur ${outils.length} ${pretes > 1 ? 'remplies' : 'remplie'}`}</small><b>{r ? r.valeur : 'À compléter'}</b></span>
          <a className="bouton" href="#">Calculettes</a>
        </div>
      </footer>
    </div>
  )
}

export function Texte({ label, valeur, onChange, type = 'text', indice, aide }: { label: string; valeur: string; onChange: (s: string) => void; type?: string; indice?: string; aide?: string }) {
  const id = useId()
  return (
    <div className="ligne">
      <label htmlFor={id}>{label}{aide && <small>{aide}</small>}</label>
      <span className="saisie texte"><input id={id} type={type} value={valeur} placeholder={indice ?? 'À saisir'} autoComplete="off" onChange={(e) => onChange(e.target.value)} /></span>
    </div>
  )
}

function Ligne({ champ: c }: { champ: Champ }) {
  const { d, modifier } = useDossier()
  const { saisi } = useEtat()
  const connu = estConnu(c, saisi)
  if (c.genre === 'bascule') return <Bascule label={c.label} aide={c.aide} info={c.info} valeur={d[c.cle]} onChange={(v) => modifier({ [c.cle]: v })} />
  if (c.genre === 'liste') {
    // Rien n'est choisi d'avance : la valeur d'exemple ne doit pas passer pour celle du client.
    const rang = connu ? c.options.findIndex(([v]) => v === d[c.cle]) : -1
    return c.deroulant
      ? <Deroulant champ={c} rang={rang} onChange={(i) => modifier({ [c.cle]: c.options[i][0] })} />
      : <Choix label={c.label} info={c.info} valeur={rang} onChange={(i) => modifier({ [c.cle]: c.options[i][0] })} options={c.options.map(([, t], i) => [i, t])} />
  }
  if (c.cle === 'prix' || c.cle === 'prixLoc')
    return <Curseur label={c.label} vide={!connu} valeur={d[c.cle]} onChange={(v) => modifier({ [c.cle]: v })} min={c.min} max={1_000_000} limite={c.limite} pas={1_000} />
  return <Nombre champ={c} connu={connu} />
}

function Deroulant({ champ: c, rang, onChange }: { champ: Champ & { genre: 'liste' }; rang: number; onChange: (i: number) => void }) {
  const id = useId()
  return (
    <div className="ligne">
      <label htmlFor={id}>{c.label}</label>
      <select id={id} value={rang} onChange={(e) => onChange(Number(e.target.value))}>
        {rang < 0 && <option value={-1} disabled>À choisir</option>}
        {c.options.map(([, t], i) => <option key={t} value={i}>{t}</option>)}
      </select>
    </div>
  )
}

function Nombre({ champ: c, connu }: { champ: Champ & { genre: 'nombre' }; connu: boolean }) {
  const { d, modifier, effacer } = useDossier()
  const id = useId()
  const [brouillon, setBrouillon] = useState<string | null>(null)
  const affiche = brouillon ?? (connu ? nombre(d[c.cle]) : '')
  const valide = (n: number) => Number.isFinite(n) && n >= c.min && n <= c.limite
  const juste = (n: number) => (c.entier ? Math.floor(n) : n)
  const n = lireNombre(affiche)
  const horsLimite = brouillon !== null && brouillon.trim() !== '' && !valide(n)
  return (
    <div className="ligne">
      <span>
        <span className="intitule"><label htmlFor={id}>{c.label}</label>{c.info && <Info cle={c.info} />}</span>
        {horsLimite
          ? <small role="alert" id={`${id}-aide`}>Entre {nombre(c.min)} et {nombre(c.limite)}</small>
          : (c.aide || c.hypothese) && <small id={`${id}-aide`}>{c.aide ?? 'Hypothèse à ajuster'}</small>}
      </span>
      <span className="saisie">
        <input
          id={id} type="text" inputMode={c.min < 0 ? 'text' : 'decimal'} autoComplete="off" placeholder="À saisir" value={affiche} size={Math.max(4, affiche.length)}
          aria-invalid={horsLimite || undefined} aria-describedby={horsLimite || c.aide || c.hypothese ? `${id}-aide` : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setBrouillon(e.target.value)
            const v = lireNombre(e.target.value)
            // Un champ vide ou impossible n'est pas un zéro : le client n'a pas encore répondu.
            if (valide(v)) modifier({ [c.cle]: juste(v) })
            else effacer([c.cle])
          }}
          onBlur={() => !horsLimite && setBrouillon(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        {c.unite && affiche !== '' && <span aria-hidden="true">{c.unite}</span>}
      </span>
    </div>
  )
}
