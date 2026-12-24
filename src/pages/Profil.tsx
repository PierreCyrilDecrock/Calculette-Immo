import { useState } from 'react'
import { COULEURS, type Couleur } from '../donnees'
import { useEtat } from '../etat'
import { Pastille } from '../ui/AConfirmer'
import { Bascule } from '../ui/champs'
import { Barre } from './Barre'
import { Texte } from './Fiche'

const NOMS: Record<Couleur, string> = { orange: 'Orange', bleu: 'Bleu', vert: 'Vert', jaune: 'Jaune', nuit: 'Nuit' }

/** Réduit le logo pour qu'il tienne dans la mémoire de l'appareil, en gardant sa transparence. */
async function reduire(fichier: File): Promise<string> {
  const url = URL.createObjectURL(fichier)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const l = image.naturalWidth || 600
    const h = image.naturalHeight || 300
    const k = Math.min(1, 700 / l, 350 / h)
    const toile = document.createElement('canvas')
    toile.width = Math.max(1, Math.round(l * k))
    toile.height = Math.max(1, Math.round(h * k))
    toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
    return toile.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function Profil() {
  const { profil: p, majProfil, enregistre } = useEtat()
  const [erreur, setErreur] = useState(false)
  const choisir = async (fichier?: File) => {
    if (!fichier) return
    try {
      majProfil({ logo: await reduire(fichier) })
      setErreur(false)
    } catch {
      setErreur(true)
    }
  }
  return (
    <>
      <Barre titre="Mon profil" retour="#reglages" vers="Retour aux réglages"><small>{enregistre ? 'Enregistré' : 'Non enregistré'}</small></Barre>
      <main className="page profil">
        <p className="aide">À remplir une fois. Ces informations signent vos PDF et restent sur cet appareil.</p>
        <section className="carte">
          <h2>Logo</h2>
          <div className="logo">{p.logo ? <img src={p.logo} alt="Votre logo" /> : 'Aucun logo'}</div>
          {erreur && <p className="aide" role="alert">Cette image n'a pas pu être lue. Essayez un fichier PNG ou JPEG.</p>}
          <label className="bouton large">Choisir une image<input type="file" accept="image/*" className="sr" onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = '' }} /></label>
          {p.logo && <button type="button" className="lien" onClick={() => majProfil({ logo: '' })}>Retirer le logo</button>}
        </section>
        <section className="carte">
          <h2>Coordonnées</h2>
          <Texte label="Nom" valeur={p.nom} onChange={(nom) => majProfil({ nom })} />
          <Texte label="Téléphone" type="tel" valeur={p.telephone} onChange={(telephone) => majProfil({ telephone })} />
          <Texte label="E-mail" type="email" valeur={p.email} onChange={(email) => majProfil({ email })} />
          <Texte label="Réseau" valeur={p.reseau} onChange={(reseau) => majProfil({ reseau })} />
          <Bascule label="Entrepreneur individuel" aide="Ajoute « EI » après votre nom" valeur={p.ei} onChange={(ei) => majProfil({ ei })} />
        </section>
        <section className="carte">
          <h2>Mentions du PDF</h2>
          <Pastille par="votre réseau" />
          <p className="aide">En bas de chaque page. Votre réseau a la formule exacte à utiliser.</p>
          <Texte label="N° RSAC" valeur={p.rsac} onChange={(rsac) => majProfil({ rsac })} />
          <Texte label="Ville du RSAC" valeur={p.rsacLieu} onChange={(rsacLieu) => majProfil({ rsacLieu })} />
          <Texte label="Agence" aide="Nom et n° de carte T" valeur={p.agence} onChange={(agence) => majProfil({ agence })} />
          <Texte label="Garant financier" aide="Celui de l'agence" valeur={p.garant} onChange={(garant) => majProfil({ garant })} />
        </section>
        <fieldset className="carte">
          <legend className="sr">Couleur du PDF</legend>
          <h2 aria-hidden="true">Couleur du PDF</h2>
          <div className="couleurs">
            {(Object.keys(COULEURS) as Couleur[]).map((c) => (
              <label key={c} style={{ background: COULEURS[c] }}><input type="radio" name="couleur" checked={p.couleur === c} onChange={() => majProfil({ couleur: c })} /><span className="sr">{NOMS[c]}</span></label>
            ))}
          </div>
        </fieldset>
      </main>
    </>
  )
}
