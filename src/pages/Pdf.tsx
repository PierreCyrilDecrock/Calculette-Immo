import { useEffect, useMemo, useState } from 'react'
import { essentiel } from '../bilan'
import { perimesPour } from '../calc/echeances'
import { nomClient } from '../donnees'
import { useDossier } from '../dossier'
import { aujourdhui, useEtat } from '../etat'
import { FAMILLE } from '../fiche'
import { CHOIX_DEPART, contenuPdf, nomFichier, outilsPrets, TITRES } from '../pdf/contenu'
import { Bascule } from '../ui/champs'
import { Perimes } from '../ui/Perimes'
import { Barre, Chevron, SansClient } from './Barre'

type Etat = { fichier: File; url: string; pages: number } | 'preparation' | 'echec'

export function Pdf({ jour = aujourdhui() }: { jour?: string }) {
  const { client, saisi, profil, marche, base } = useEtat()
  const { d } = useDossier()
  const [choix, setChoix] = useState(CHOIX_DEPART)
  const [sources, setSources] = useState(true)
  const [mot, setMot] = useState('Merci pour votre accueil. Voici les chiffres vus ensemble.')
  const [etat, setEtat] = useState<Etat>('preparation')
  const [message, setMessage] = useState('')

  const prets = useMemo(() => (client ? outilsPrets(client, d, saisi) : []), [client, d, saisi])
  const retenus = prets.filter((o) => choix.has(o.id)).length

  // Le PDF est prêt avant l'appui sur « Envoyer » : le partage de l'iPhone n'attend pas.
  useEffect(() => {
    if (!client || !retenus) return
    let annule = false
    let url = ''
    setEtat('preparation')
    const t = setTimeout(async () => {
      try {
        const { creerPdf } = await import('../pdf/document')
        if (annule) return
        const doc = creerPdf(contenuPdf({ client, d, saisi, choix, sources, mot, profil, marche, jour }), profil)
        const fichier = new File([doc.output('blob')], nomFichier(client), { type: 'application/pdf' })
        url = URL.createObjectURL(fichier)
        setEtat({ fichier, url, pages: doc.getNumberOfPages() })
      } catch {
        if (!annule) setEtat('echec')
      }
    }, 350)
    return () => {
      annule = true
      clearTimeout(t)
      if (url) URL.revokeObjectURL(url)
    }
  }, [client, d, saisi, choix, sources, mot, profil, marche, jour, retenus])

  const barre = <Barre titre="PDF pour le client" retour="#" vers="Retour à l'accueil" />
  if (!client) return <>{barre}<SansClient /></>
  if (!prets.length)
    return <>{barre}<main className="page vide"><p>Il manque des chiffres pour préparer le PDF.</p><a className="bouton" href="#fiche">Compléter la fiche</a></main></>

  const pret = typeof etat === 'object' && retenus > 0 ? etat : null
  // Le partage natif joint le fichier à Mail, Messages ou WhatsApp. Sur ordinateur, on l'enregistre.
  const partage = pret !== null && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [pret.fichier] })
  const enregistrer = () => {
    const a = document.createElement('a')
    a.href = pret!.url
    a.download = pret!.fichier.name
    a.click()
    setMessage('Le PDF est dans vos téléchargements.')
  }
  const envoyer = async () => {
    setMessage('')
    if (!partage) return enregistrer()
    try {
      await navigator.share({ files: [pret!.fichier], title: TITRES[client.projet] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') enregistrer()
    }
  }
  const r = essentiel(client.projet, d, saisi)
  const basculer = (id: string, v: boolean) => setChoix((avant) => {
    const apres = new Set(avant)
    if (v) apres.add(id)
    else apres.delete(id)
    return apres
  })

  return (
    <div className={FAMILLE[client.projet]}>
      {barre}
      <main className="page pdf">
        <section className="bloc">
          <span className="feuille-pdf" aria-hidden="true"><i /><b /><i /><i /><i /></span>
          <div>
            <h2>{TITRES[client.projet]}</h2>
            <p>{nomClient(client)}</p>
            {r && <p>{r.valeur}</p>}
            {pret && <a className="lien" href={pret.url} target="_blank" rel="noreferrer">Voir l'aperçu</a>}
          </div>
        </section>
        <Perimes liste={perimesPour(prets.filter((o) => choix.has(o.id)).flatMap((o) => o.sources), d.taux !== base.taux, marche.releve, jour)} />
        {!profil.nom && <a className="carte vers" href="#profil"><span><b>Ajoutez votre nom et votre logo</b><small>Ils signeront le document</small></span><Chevron /></a>}
        <section className="carte">
          <h2>Dans le document</h2>
          {prets.map((o) => {
            const x = o.resultat(d)
            return <Bascule key={o.id} label={o.titre} aide={`${x.label} : ${x.format(x.valeur)}`} valeur={choix.has(o.id)} onChange={(v) => basculer(o.id, v)} />
          })}
          <Bascule label="Hypothèses et sources" aide="Chiffres de la fiche et règles appliquées" valeur={sources} onChange={setSources} />
        </section>
        <section className="carte">
          <h2><label htmlFor="mot">Votre mot</label></h2>
          <textarea id="mot" rows={3} maxLength={600} value={mot} onChange={(e) => setMot(e.target.value)} />
          <p className="aide">Placé en haut de la première page.</p>
        </section>
        <div className="envoi">
          <button type="button" className="bouton large" disabled={!pret} onClick={envoyer}>{pret && !partage ? 'Enregistrer le PDF' : 'Envoyer au client'}</button>
          <p className="aide" role="status">
            {message || (!retenus ? 'Choisissez au moins un résultat.' : etat === 'echec' ? 'Le PDF n’a pas pu être créé. Vérifiez votre connexion, puis rouvrez cette page.' : pret ? `${pret.pages} page${pret.pages > 1 ? 's' : ''}, ${partage ? 'par Mail, Messages ou WhatsApp' : 'à joindre à un e-mail'}` : 'Préparation du PDF…')}
          </p>
          {profil.nom && <a className="lien" href="#profil">Modifier mon nom ou mon logo</a>}
        </div>
      </main>
    </div>
  )
}
