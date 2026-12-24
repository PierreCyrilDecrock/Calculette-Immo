import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { departementDe, ecartAuSecteur, ECART_SURFACE, type Comparable, type TypeBien } from '../calc/secteur'
import { DEPARTEMENTS } from '../calc/baremes'
import { useDossier } from '../dossier'
import { aujourdhui, useEtat } from '../etat'
import { dateLongue, eur, moisAnnee, nombre, pluriel } from '../format'
import { chercherAdresses, chercherDpe, chercherRisques, chercherVentes, ventesPubliees, type Adresse, type DpeTrouve, type Risque, type Risques, type Ventes } from '../services'
import { Choix, Compteur, Curseur, Plus } from '../ui/champs'
import { Info } from '../ui/Info'
import { Barre, Chevron } from './Barre'

type Charge<T> = { etat: 'attente' } | { etat: 'erreur' } | { etat: 'pret'; valeur: T }

/** Relance l'appel quand la demande change, et ignore les réponses arrivées trop tard. */
function useCharge<T>(charger: ((signal: AbortSignal) => Promise<T>) | null) {
  const [recu, setRecu] = useState<{ pour: unknown; charge: Charge<T> } | null>(null)
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (!charger) return
    const arret = new AbortController()
    const poser = (charge: Charge<T>) => !arret.signal.aborted && setRecu({ pour: charger, charge })
    charger(arret.signal).then((valeur) => poser({ etat: 'pret', valeur }), () => poser({ etat: 'erreur' }))
    return () => arret.abort()
  }, [charger, essai])
  const relancer = () => {
    setRecu(null)
    setEssai((n) => n + 1)
  }
  return [recu?.pour === charger ? recu.charge : { etat: 'attente' } as Charge<T>, relancer] as const
}

/** Attend que la valeur se stabilise, pour ne pas lancer un appel à chaque cran du curseur. */
function useCalme<T>(valeur: T, delai = 500) {
  const [calme, setCalme] = useState(valeur)
  useEffect(() => {
    const t = setTimeout(() => setCalme(valeur), delai)
    return () => clearTimeout(t)
  }, [valeur, delai])
  return calme
}

export function RendezVous() {
  const { client, majClient } = useEtat()
  const [adresse, setAdresse] = useState<Adresse | null>(null)
  const choisir = (a: Adresse) => {
    setAdresse(a)
    if (client) majClient({ adresse: a.label })
  }
  return (
    <div className="vendeur">
      <Barre titre="Préparer un rendez-vous" retour="#" vers="Retour à l'accueil" />
      <main className="page rendez-vous">
        {adresse
          ? <section className="carte lieu"><h2>{adresse.label}</h2><button type="button" className="lien" onClick={() => setAdresse(null)}>Changer d'adresse</button></section>
          : <Recherche depart={client?.adresse ?? ''} onChoix={choisir} />}
        {adresse && <Preparation key={adresse.id} adresse={adresse} />}
      </main>
    </div>
  )
}

function Recherche({ depart, onChoix }: { depart: string; onChoix: (a: Adresse) => void }) {
  const id = useId()
  const [q, setQ] = useState(depart)
  const [demande, setDemande] = useState('')
  const charger = useCallback((signal: AbortSignal) => chercherAdresses(demande, signal), [demande])
  const [r, relancer] = useCharge(demande ? charger : null)
  const valide = /^[\p{L}\d]/u.test(q.trim()) && q.trim().length >= 3
  return (
    <section className="carte">
      <form onSubmit={(e) => {
        e.preventDefault()
        if (!valide) return
        if (q.trim() === demande) relancer()
        setDemande(q.trim())
      }}>
        <label htmlFor={id}>Adresse du bien</label>
        <div className="chercher">
          <input id={id} type="text" value={q} placeholder="12 rue des Lilas, Lyon" autoComplete="off" enterKeyHint="search" onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className="bouton" disabled={!valide}>Chercher</button>
        </div>
      </form>
      <p className="aide">En cherchant, l'adresse part vers l'IGN, puis sa position vers data.gouv.fr, l'Ademe et Géorisques. Le nom et les chiffres du client restent sur cet appareil.</p>
      <div aria-live="polite">
        {demande && r.etat === 'attente' && <Attente>Recherche de l'adresse…</Attente>}
        {demande && r.etat === 'erreur' && <Erreur service="La recherche d'adresse" onRelancer={relancer} />}
        {r.etat === 'pret' && (r.valeur.length
          ? r.valeur.map((a) => <button key={a.id} type="button" className="vers" onClick={() => onChoix(a)}><span><b>{a.label}</b>{!a.exacte && <small>Sans numéro : la recherche sera moins précise</small>}</span><Chevron /></button>)
          : <p className="aide">Aucune adresse trouvée. Ajoutez la commune ou le code postal.</p>)}
      </div>
    </section>
  )
}

const Attente = ({ children }: { children: ReactNode }) => <p className="attente">{children}</p>
const Erreur = ({ service, onRelancer }: { service: string; onRelancer: () => void }) => (
  <p className="alerte" role="alert">{service} ne répond pas. <button type="button" className="lien" onClick={onRelancer}>Réessayer</button></p>
)

function Preparation({ adresse }: { adresse: Adresse }) {
  const { d, modifier } = useDossier()
  const { client, saisi } = useEtat()
  // Avec un client, on n'interroge rien sur la base d'une surface ou d'un type d'exemple.
  const sansType = client !== null && !('typeBien' in saisi)
  const sansSurface = client !== null && !('surface' in saisi)
  return (
    <>
      <section className="carte champs">
        <h2>Le bien</h2>
        <Choix<TypeBien | ''> label="Type de bien" valeur={sansType ? '' : d.typeBien} onChange={(t) => t && modifier({ typeBien: t })} options={[['appartement', 'Appartement'], ['maison', 'Maison']]} />
        <Curseur label="Surface du bien" vide={sansSurface} valeur={d.surface} onChange={(surface) => modifier({ surface })} min={9} max={250} limite={2_000} pas={1} unite="m²" />
      </section>
      {!ventesPubliees(adresse)
        ? <section className="carte"><h2>Ventes autour</h2><p>Les ventes de ce département ne figurent pas dans le fichier public de l'État. C'est le cas du Bas-Rhin, du Haut-Rhin, de la Moselle et de Mayotte. Relevez vos ventes comparables auprès d'un notaire.</p></section>
        : sansType || sansSurface
          ? <section className="carte"><h2>Ventes autour</h2><p>Indiquez le type de bien et sa surface pour voir les ventes comparables.</p></section>
          : <LesVentes adresse={adresse} type={d.typeBien} surface={d.surface} />}
      <LesDpe adresse={adresse} />
      <LesRisques adresse={adresse} />
      <p className="note">Informations publiques, à vérifier avant tout engagement. Elles ne remplacent ni une visite, ni les diagnostics, ni l'état des risques.</p>
    </>
  )
}

/* ---------- Ventes ---------- */

const metres = (m: number) => (m < 1_000 ? `${nombre(Math.round(m / 10) * 10)}\u00a0m` : `${nombre(Math.round(m / 100) / 10)}\u00a0km`)

function LesVentes({ adresse, type, surface }: { adresse: Adresse; type: TypeBien; surface: number }) {
  const voulue = useCalme(surface)
  const charger = useCallback((signal: AbortSignal) => chercherVentes({ ...adresse, type, surface: voulue }, aujourdhui(), signal), [adresse, type, voulue])
  const [r, relancer] = useCharge(charger)
  if (r.etat === 'pret' && r.valeur.secteur) return <Secteur key={`${type}-${voulue}`} adresse={adresse} type={type} ventes={r.valeur} />
  return (
    <section className="carte" aria-live="polite">
      <h2>Ventes autour</h2>
      {r.etat === 'attente' && <Attente>Lecture des ventes signées chez le notaire…</Attente>}
      {r.etat === 'erreur' && <Erreur service="Le fichier des ventes" onRelancer={relancer} />}
      {r.etat === 'pret' && <p>Aucune vente comparable depuis {r.valeur.depuis} autour de cette adresse.</p>}
    </section>
  )
}

const AFFICHEES = 6

function Secteur({ adresse, type, ventes: { secteur, depuis } }: { adresse: Adresse; type: TypeBien; ventes: Ventes }) {
  const { modifier } = useDossier()
  const s = secteur!
  const [choix, setChoix] = useState(() => s.ventes.slice(0, 3).map((v) => v.id))
  const retenues = s.ventes.filter((v) => choix.includes(v.id))
  const ecart = retenues.length === 3 ? ecartAuSecteur(retenues, s) : 0
  const basculer = (id: string) => setChoix((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  const ligne = (v: Comparable) => <Vente key={v.id} vente={v} retenue={choix.includes(v.id)} bloquee={choix.length >= 3 && !choix.includes(v.id)} onChange={() => basculer(v.id)} />
  const utiliser = () => {
    const [a, b, c] = retenues
    const dept = departementDe(adresse.codeCommune)
    modifier({
      prixA: a.prix, surfaceA: a.surface, prixB: b.prix, surfaceB: b.surface, prixC: c.prix, surfaceC: c.surface,
      ...(DEPARTEMENTS.some(([n]) => n === dept) && { dept }),
    })
    location.hash = 'estimation'
  }
  return (
    <>
      <section className="bloc" aria-label="Prix autour du bien">
        <h2>Prix médian autour du bien</h2>
        <p className="grand"><Compteur valeur={s.median} format={eur} /></p>
        <p className="phrase">par m², d'après {pluriel(s.ventes.length, `vente`)} {type === 'maison' ? 'de maisons' : "d'appartements"} de surface voisine, à moins de {metres(s.rayon)}, depuis {depuis}.</p>
        <dl>
          <div><dt>Une vente sur quatre est sous</dt><dd>{eur(s.quartiles[0])} / m²</dd></div>
          <div><dt>Une vente sur quatre dépasse</dt><dd>{eur(s.quartiles[1])} / m²</dd></div>
          <div><dt>Vente la plus récente</dt><dd>{moisAnnee(s.ventes.reduce((m, v) => (v.date > m ? v.date : m), ''))}</dd></div>
        </dl>
      </section>
      <section className="carte">
        <h2>Ventes autour<Info cle="ventesSecteur" /></h2>
        {s.ventes.length < 3
          ? <p className="aide">Il en faut trois pour remplir l'estimation. Complétez avec vos propres ventes dans la calculette.</p>
          : <p className="aide">Les trois plus ressemblantes sont cochées. Changez-les si vous connaissez mieux le secteur.</p>}
        <ul className="ventes">{s.ventes.slice(0, AFFICHEES).map(ligne)}</ul>
        {s.ventes.length > AFFICHEES && <Plus titre={`Voir ${pluriel(Math.min(s.ventes.length, 40) - AFFICHEES, 'autre')} ${s.ventes.length - AFFICHEES > 1 ? 'ventes' : 'vente'}`}><ul className="ventes">{s.ventes.slice(AFFICHEES, 40).map(ligne)}</ul></Plus>}
        {retenues.length === 3 && Math.abs(ecart) >= 10 && <p className="alerte">Ces trois ventes donnent {eur(s.median * (1 + ecart / 100))} / m², soit {nombre(Math.round(Math.abs(ecart)))} % {ecart > 0 ? 'de plus' : 'de moins'} que le secteur. Assurez-vous qu'elles ressemblent au bien.</p>}
        {s.ventes.length >= 3 && <button type="button" className="bouton large" disabled={retenues.length !== 3} onClick={utiliser}>{retenues.length === 3 ? 'Estimer avec ces trois ventes' : `Cochez encore ${pluriel(3 - retenues.length, 'vente')}`}</button>}
        <p className="aide">
          {type === 'maison' ? 'Le prix des maisons comprend le terrain. ' : ''}Surface à {ECART_SURFACE} % près. Ni l'état ni l'étage ne figurent dans ces données.
          {s.ecartees > 0 && ` ${pluriel(s.ecartees, 'vente')} au prix hors norme ${s.ecartees > 1 ? 'ont été écartées' : 'a été écartée'}.`}
        </p>
      </section>
    </>
  )
}

function Vente({ vente: v, retenue, bloquee, onChange }: { vente: Comparable; retenue: boolean; bloquee: boolean; onChange: () => void }) {
  const plus = [v.pieces > 0 && pluriel(v.pieces, 'pièce'), v.terrain > 0 && `terrain ${nombre(v.terrain)}\u00a0m²`, v.dependance && 'avec annexe'].filter(Boolean)
  return (
    <li>
      <label>
        <input type="checkbox" checked={retenue} disabled={bloquee} onChange={onChange} />
        <span><b>{eur(v.prix)}, {nombre(v.surface)} m²</b><small>{[v.adresse.toLocaleLowerCase('fr'), `à ${metres(v.distance)}`].filter(Boolean).join(', ')}</small><small>{[moisAnnee(v.date), ...plus].join(', ')}</small></span>
        <em>{eur(v.prixM2)}<small> / m²</small></em>
      </label>
    </li>
  )
}

/* ---------- DPE ---------- */

function LesDpe({ adresse }: { adresse: Adresse }) {
  const charger = useCallback((signal: AbortSignal) => chercherDpe(adresse, aujourdhui(), signal), [adresse])
  const [r, relancer] = useCharge(adresse.exacte ? charger : null)
  return (
    <section className="carte" aria-live="polite">
      <h2>DPE à cette adresse<Info cle="dpeAdresse" /></h2>
      {!adresse.exacte ? <p>Il faut le numéro dans la rue pour retrouver les DPE.</p>
        : r.etat === 'attente' ? <Attente>Lecture des diagnostics…</Attente>
        : r.etat === 'erreur' ? <Erreur service="La base des DPE" onRelancer={relancer} />
        : r.valeur.length === 0 ? <p>Aucun DPE valable trouvé à cette adresse. Demandez-le au vendeur : il est obligatoire dès l'annonce.</p>
        : <ListeDpe dpe={r.valeur} />}
    </section>
  )
}

function ListeDpe({ dpe }: { dpe: DpeTrouve[] }) {
  const { d, modifier } = useDossier()
  const { client, saisi } = useEtat()
  const [retenu, setRetenu] = useState('')
  const ligne = (x: DpeTrouve) => {
    const actif = retenu === x.numero && d.dpe === x.classe && (client === null || 'dpe' in saisi)
    return (
      <li key={x.numero}>
        <i className={`classe-${x.classe}`}>{x.classe}</i>
        <span><b>{[x.surface && `${nombre(x.surface)} m²`, x.situation].filter(Boolean).join(', ') || (x.type === 'maison' ? 'Maison' : 'Appartement')}</b><small>{x.date && dateLongue(x.date)}{x.electrique && ', chauffage électrique : classe à vérifier'}</small></span>
        <button type="button" className="lien" aria-pressed={actif} aria-label={`Retenir le DPE ${x.classe}${x.surface ? ` de ${nombre(x.surface)} m²` : ''}`} onClick={() => { setRetenu(x.numero); modifier({ dpe: x.classe }) }}>{actif ? 'Retenu' : 'Retenir'}</button>
      </li>
    )
  }
  return (
    <>
      <p className="aide">Repérez celui du bien par sa surface et son étage, puis retenez-le pour l'estimation.</p>
      <ul className="dpe">{dpe.slice(0, 5).map(ligne)}</ul>
      {dpe.length > 5 && <Plus titre={`Voir ${pluriel(dpe.length - 5, 'autre')} DPE`}><ul className="dpe">{dpe.slice(5).map(ligne)}</ul></Plus>}
    </>
  )
}

/* ---------- Risques ---------- */

function LesRisques({ adresse }: { adresse: Adresse }) {
  const charger = useCallback((signal: AbortSignal) => chercherRisques(adresse, signal), [adresse])
  const [r, relancer] = useCharge(charger)
  return (
    <section className="carte" aria-live="polite">
      <h2>Risques du secteur<Info cle="risquesAdresse" /></h2>
      {r.etat === 'attente' ? <Attente>Lecture de Géorisques…</Attente>
        : r.etat === 'erreur' ? <Erreur service="Géorisques" onRelancer={relancer} />
        : <DetailRisques risques={r.valeur} exacte={adresse.exacte} />}
    </section>
  )
}

const ListeRisques = ({ risques }: { risques: Risque[] }) => (
  <dl className="lignes">{risques.map((x) => <div key={x.nom}><dt>{x.nom}{x.precision && <small>{x.precision}</small>}</dt><dd>{x.niveau || 'Signalé'}</dd></div>)}</dl>
)

function DetailRisques({ risques: r, exacte }: { risques: Risques; exacte: boolean }) {
  return (
    <>
      <p className="aide">{r.adresse.length ? `${pluriel(r.adresse.length, 'risque')} ${r.adresse.length > 1 ? 'signalés' : 'signalé'} ${exacte ? 'à cette adresse' : 'au centre de cette rue ou de ce lieu'}.` : 'Aucun risque signalé à cette adresse.'}</p>
      {r.adresse.length > 0 && <ListeRisques risques={r.adresse} />}
      {r.inconnus.length > 0 && <Plus titre={`${pluriel(r.inconnus.length, 'risque')} dans la commune, à vérifier pour le bien`}><ListeRisques risques={r.inconnus} /></Plus>}
      {r.ailleurs.length > 0 && <Plus titre={`${pluriel(r.ailleurs.length, 'risque')} dans la commune, mais pas à cette adresse`}><ListeRisques risques={r.ailleurs} /></Plus>}
      {r.rapport && <a className="lien" href={r.rapport} target="_blank" rel="noreferrer">Ouvrir le rapport officiel</a>}
    </>
  )
}
