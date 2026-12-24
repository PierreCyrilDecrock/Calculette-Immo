import type { ReactNode } from 'react'

export const Barre = ({ titre, retour, vers, children }: { titre: string; retour: string; vers: string; children?: ReactNode }) => (
  <header className="page barre">
    <a href={retour} aria-label={vers}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></a>
    <h1>{titre}</h1>
    {children}
  </header>
)

export const Chevron = () => <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>

export const SansClient = () => (
  <main className="page vide">
    <p>Aucune fiche client n'est ouverte.</p>
    <a className="bouton" href="#clients">Voir mes clients</a>
  </main>
)
