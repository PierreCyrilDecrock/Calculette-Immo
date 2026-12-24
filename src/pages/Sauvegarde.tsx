import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useAffichage } from '../affichage'
import { nomClient, type Client } from '../donnees'
import { aujourdhui, useEtat } from '../etat'
import { pluriel } from '../format'
import {
  aSauvegarder, chiffrer, comparer, ErreurSauvegarde, lireContenu, LONGUEUR_MIN, memesReglages, motDePasseValide, nomSauvegarde, ouvrir, reconnaitre, sansReglages,
  type Contenu, type Raison,
} from '../sauvegarde'
import { OUTILS } from '../tools'
import { Bascule } from '../ui/champs'
import { Barre } from './Barre'

const ERREURS: Record<Raison, string> = {
  etranger: "Ce fichier n'est pas une sauvegarde de Calculette Immo, ou il est incomplet.",
  version: "Ce fichier vient d'une version plus récente de l'application. Rechargez cette page, puis réessayez.",
  motDePasse: "Ce mot de passe n'ouvre pas le fichier. Vérifiez les majuscules et les espaces.",
  navigateur: "Ce navigateur ne permet pas de protéger un fichier ici. Ouvrez l'application depuis son adresse en https.",
}
const expliquer = (e: unknown, sinon: string) => (e instanceof ErreurSauvegarde ? ERREURS[e.raison] : sinon)

export function Sauvegarde() {
  const { clients, profil, personnel, marche, enregistre } = useEtat()
  const { masquees } = useAffichage()
  const contenu = useMemo(() => lireContenu({ clients, profil, personnel, marche, masquees }), [clients, profil, personnel, marche, masquees])
  const rien = contenu.clients.length === 0 && sansReglages(contenu)
  // Sur un appareil neuf, on vient reprendre ses fiches : cette partie reste alors en premier.
  const [neuf] = useState(contenu.clients.length === 0)
  return (
    <>
      <Barre titre="Sauvegarde" retour="#clients" vers="Retour aux clients" />
      <main className="page sauvegarde">
        {!enregistre && <p className="alerte" role="alert">Cet appareil n'a pas pu tout enregistrer. Gardez votre fichier, vérifiez l'espace disponible, ou quittez la navigation privée.</p>}
        {!neuf && !rien && <Creer contenu={contenu} />}
        <Reprendre contenu={contenu} />
        {neuf && !rien && <Creer contenu={contenu} />}
        <p className="aide">Le fichier contient les coordonnées et les chiffres de vos clients. Ne le confiez à personne, et supprimez les copies devenues inutiles.</p>
      </main>
    </>
  )
}

function MotDePasse({ label, valeur, onChange, nouveau, aide }: { label: string; valeur: string; onChange: (s: string) => void; nouveau?: boolean; aide?: ReactNode }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <span className="saisie secret">
        <input
          id={id} type={visible ? 'text' : 'password'} value={valeur} onChange={(e) => onChange(e.target.value)} aria-describedby={aide ? `${id}-aide` : undefined}
          autoComplete={nouveau ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        />
        <button type="button" aria-pressed={visible} aria-label={`Afficher : ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>{visible ? 'Masquer' : 'Afficher'}</button>
      </span>
      {aide && <p className="aide" id={`${id}-aide`}>{aide}</p>}
    </div>
  )
}

function Creer({ contenu }: { contenu: Contenu }) {
  const { clients, sauvegarde, noterSauvegarde } = useEtat()
  const [motDePasse, setMotDePasse] = useState('')
  const [etat, setEtat] = useState<'saisie' | 'preparation' | { fichier: File; instant: number }>('saisie')
  const [message, setMessage] = useState('')
  const pret = typeof etat === 'object' ? etat : null
  // Des fiches reprises entre-temps rendent le fichier déjà créé incomplet.
  useEffect(() => setEtat('saisie'), [contenu])
  const n = contenu.clients.length
  const restantes = aSauvegarder(clients, sauvegarde)

  const enregistrer = (fichier: File, instant: number) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(fichier)
    a.download = fichier.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
    noterSauvegarde(instant)
    setMessage(`Le fichier ${fichier.name} est dans vos téléchargements. Copiez-le ailleurs que sur cet appareil.`)
  }
  const partageable = (fichier: File) => matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [fichier] })

  const creer = async (e: FormEvent) => {
    e.preventDefault()
    if (!motDePasseValide(motDePasse)) return setMessage(`Le mot de passe doit compter au moins ${LONGUEUR_MIN} caractères.`)
    setMessage('')
    setEtat('preparation')
    // L'heure est prise avant l'écriture : une modification faite entre-temps comptera comme non sauvegardée.
    const instant = Date.now()
    try {
      const fichier = new File([await chiffrer(contenu, motDePasse)], nomSauvegarde(aujourdhui()), { type: 'text/plain' })
      setEtat({ fichier, instant })
      // Un téléphone n'ouvre le partage que juste après un appui : il faut alors un second bouton.
      if (!partageable(fichier)) enregistrer(fichier, instant)
    } catch (x) {
      setEtat('saisie')
      setMessage(expliquer(x, "Le fichier n'a pas pu être créé."))
    }
  }
  const envoyer = async () => {
    if (!pret) return
    setMessage('')
    if (!partageable(pret.fichier)) return enregistrer(pret.fichier, pret.instant)
    try {
      await navigator.share({ files: [pret.fichier] })
      noterSauvegarde(pret.instant)
      setMessage('Fichier envoyé. Gardez aussi le mot de passe.')
    } catch (x) {
      if ((x as Error).name !== 'AbortError') enregistrer(pret.fichier, pret.instant)
    }
  }

  return (
    <section className="carte">
      <h2>Créer un fichier</h2>
      <p>{n > 0 ? `${pluriel(n, 'fiche')}, votre profil et vos réglages` : 'Votre profil et vos réglages'}, dans un fichier protégé. Rangez-le hors de cet appareil, ou ouvrez-le sur un autre.</p>
      {sauvegarde > 0 && restantes > 0 && <p className="aide">{restantes > 1 ? `${restantes} fiches ont changé` : 'Une fiche a changé'} depuis la dernière sauvegarde.</p>}
      <form onSubmit={creer}>
        <MotDePasse
          label="Mot de passe du fichier" nouveau valeur={motDePasse}
          onChange={(m) => { setMotDePasse(m); setEtat('saisie'); setMessage('') }}
          aide={`${LONGUEUR_MIN} caractères au moins, par exemple quatre mots sans lien. Notez-le : personne ne peut le retrouver, et le fichier ne s'ouvre pas sans lui.`}
        />
        {pret
          ? <button type="button" className="bouton large" onClick={envoyer}>{partageable(pret.fichier) ? 'Envoyer ou ranger le fichier' : 'Enregistrer à nouveau'}</button>
          : <button className="bouton large" disabled={!motDePasse || etat === 'preparation'}>{etat === 'preparation' ? 'Création…' : 'Créer le fichier'}</button>}
        <p className="message" role="status">{message || (pret && 'Votre fichier est prêt.')}</p>
      </form>
    </section>
  )
}

function Reprendre({ contenu: ici }: { contenu: Contenu }) {
  const { importer, enregistre } = useEtat()
  const { regler } = useAffichage()
  const [fichier, setFichier] = useState<{ nom: string; texte: string } | null>(null)
  const [motDePasse, setMotDePasse] = useState('')
  const [attente, setAttente] = useState(false)
  const [lu, setLu] = useState<Contenu | null>(null)
  const [reglages, setReglages] = useState(false)
  const [message, setMessage] = useState('')

  const fermer = (m = '') => { setFichier(null); setLu(null); setMotDePasse(''); setMessage(m) }
  const choisir = async (f?: File) => {
    if (!f) return
    fermer()
    try {
      const texte = await f.text()
      reconnaitre(texte)
      setFichier({ nom: f.name, texte })
    } catch (x) {
      setMessage(expliquer(x, "Ce fichier n'a pas pu être lu."))
    }
  }
  const dechiffrer = async (e: FormEvent) => {
    e.preventDefault()
    setMessage('')
    setAttente(true)
    try {
      const c = await ouvrir(fichier!.texte, motDePasse)
      setLu(c)
      // Un profil déjà rempli ici n'est jamais remplacé sans que ce soit demandé.
      setReglages(!ici.profil.nom)
    } catch (x) {
      setMessage(expliquer(x, "Ce fichier n'a pas pu être ouvert."))
    } finally {
      setAttente(false)
    }
  }

  const bilan = lu && comparer(ici.clients, lu.clients)
  const autresReglages = lu !== null && !sansReglages(lu) && !memesReglages(ici, lu)
  const changements = bilan ? bilan.ajouts.length + bilan.majs.length : 0
  const valider = () => {
    const avecReglages = autresReglages && reglages
    importer(lu!, avecReglages)
    if (avecReglages) {
      regler(OUTILS.map((o) => o.id), true)
      regler(lu!.masquees, false)
    }
    fermer([
      bilan!.ajouts.length > 0 && `${pluriel(bilan!.ajouts.length, 'fiche')} ${bilan!.ajouts.length > 1 ? 'ajoutées' : 'ajoutée'}.`,
      bilan!.majs.length > 0 && `${pluriel(bilan!.majs.length, 'fiche')} ${bilan!.majs.length > 1 ? 'mises' : 'mise'} à jour.`,
      avecReglages && 'Profil et réglages repris.',
    ].filter(Boolean).join(' '))
  }

  return (
    <section className="carte">
      <h2>Ouvrir un fichier</h2>
      {!fichier && <p>Reprenez ici les fiches d'un autre appareil. Rien n'est supprimé : chaque fiche garde sa version la plus récente.</p>}
      {fichier && <p className="fichier">{fichier.nom}</p>}
      {fichier && !lu && (
        <form onSubmit={dechiffrer}>
          <MotDePasse label="Mot de passe choisi à la création" valeur={motDePasse} onChange={(m) => { setMotDePasse(m); setMessage('') }} />
          <button className="bouton large" disabled={!motDePasse || attente}>{attente ? 'Ouverture…' : 'Ouvrir'}</button>
        </form>
      )}
      {bilan && (
        <>
          <Groupe titre="À ajouter" fiches={bilan.ajouts} />
          <Groupe titre="À mettre à jour" aide="Le fichier est plus récent." fiches={bilan.majs} />
          <Groupe titre="Conservées" aide="Modifiées plus récemment sur cet appareil." fiches={bilan.gardees} />
          {bilan.identiques.length > 0 && <p className="aide">{pluriel(bilan.identiques.length, 'fiche')} déjà à jour.</p>}
          {autresReglages && <Bascule label="Reprendre aussi mon profil et mes réglages" aide="Remplace ceux de cet appareil" valeur={reglages} onChange={setReglages} />}
          {changements > 0 || autresReglages
            ? <button type="button" className="bouton large" disabled={changements === 0 && !reglages} onClick={valider}>Reprendre sur cet appareil</button>
            : <p>Rien à reprendre : cet appareil est déjà à jour.</p>}
        </>
      )}
      {fichier
        ? <button type="button" className="lien" onClick={() => fermer()}>{lu && changements === 0 && !autresReglages ? 'Fermer' : 'Annuler'}</button>
        : <label className="bouton clair large">Choisir le fichier<input type="file" accept=".txt,text/plain" className="sr" onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = '' }} /></label>}
      <p className="message" role="status">{enregistre && message}</p>
    </section>
  )
}

const Groupe = ({ titre, aide, fiches }: { titre: string; aide?: string; fiches: Client[] }) => fiches.length > 0 && (
  <div className="groupe-fiches">
    <h3>{titre}</h3>
    {aide && <p className="aide">{aide}</p>}
    <ul>{fiches.map((c) => <li key={c.id}>{nomClient(c)}</li>)}</ul>
  </div>
)
