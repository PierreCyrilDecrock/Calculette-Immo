import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { VERIFIE_LE } from '../calc/baremes'
import { SOURCES, type CleSource, type Source } from '../calc/sources'
import { useEtat } from '../etat'
import { dateLongue } from '../format'
import { sourceAffichee } from './sources'

/** Petit « i » qui ouvre la règle appliquée, un extrait et le lien vers la source. */
export function Info({ cle }: { cle: CleSource }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      <button type="button" className="info" aria-label={`Source : ${SOURCES[cle].titre}`} onClick={() => setOuvert(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" /><path d="M10 9.2v5M10 5.9v.1" /></svg>
      </button>
      {ouvert && <FenetreSource cle={cle} onFermer={() => setOuvert(false)} />}
    </>
  )
}

/** Hors de la page, pour ne pas hériter des styles du bloc qui contient le bouton. */
export function FenetreSource({ cle, onFermer }: { cle: CleSource; onFermer: () => void }) {
  const { marche } = useEtat()
  const verifie = cle === 'tauxCredit' && marche.perso ? dateLongue(marche.releve) : VERIFIE_LE
  return createPortal(<Fenetre source={sourceAffichee(cle, marche)} verifie={verifie} onFermer={onFermer} />, document.body)
}

function Fenetre({ source: s, verifie, onFermer }: { source: Source; verifie: string; onFermer: () => void }) {
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
  }, [])
  const fermer = () => ref.current?.close()
  return (
    <dialog ref={ref} className="source" aria-labelledby={id} onClose={onFermer} onClick={(e) => e.target === e.currentTarget && fermer()}>
      <div>
        <h2 id={id}>{s.titre}</h2>
        <p>{s.regle}</p>
        {s.extrait && <blockquote>« {s.extrait} »</blockquote>}
        {s.lien && <a href={s.lien.url} target="_blank" rel="noreferrer">{s.lien.nom}</a>}
        <small>{s.lien ? `Vérifié le ${verifie}` : 'Valeur à adapter à votre dossier'}</small>
        <button type="button" onClick={fermer}>Fermer</button>
      </div>
    </dialog>
  )
}
