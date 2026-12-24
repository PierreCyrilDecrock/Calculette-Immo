import { useAffichage } from './affichage'
import { Chevron } from './pages/Barre'
import { OUTILS } from './tools'
import { CATEGORIES } from './tools/type'
import { Bascule } from './ui/champs'

export function Reglages() {
  const { masquees, regler } = useAffichage()
  const affichees = OUTILS.filter((o) => !masquees.includes(o.id)).length
  const toutes = OUTILS.map((o) => o.id)
  return (
    <>
      <header className="page barre">
        <a href="#" aria-label="Retour à l'accueil"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></a>
        <h1>Réglages</h1>
      </header>
      <main className="page reglages">
        <nav className="carte" aria-label="Autres réglages">
          <a className="vers" href="#profil"><span><b>Mon profil</b><small>Votre nom et votre logo sur les PDF</small></span><Chevron /></a>
          <a className="vers" href="#sauvegarde"><span><b>Sauvegarde</b><small>Protéger vos fiches ou les passer sur un autre appareil</small></span><Chevron /></a>
          <a className="vers" href="#baremes"><span><b>Taux et barèmes</b><small>Dates, sources et taux du crédit</small></span><Chevron /></a>
        </nav>
        <header>
          <h2>Calculettes affichées</h2>
          <p>Gardez sur l'accueil celles qui vous servent. Vos chiffres sont conservés, même pour une calculette masquée.</p>
        </header>
        <div className="tout">
          <output aria-live="polite">{affichees} sur {OUTILS.length}</output>
          <button type="button" className="bouton" disabled={affichees === OUTILS.length} onClick={() => regler(toutes, true)}>Tout afficher</button>
          <button type="button" className="bouton clair" disabled={affichees === 0} onClick={() => regler(toutes, false)}>Rien afficher</button>
        </div>
        <div className="groupes">
          {CATEGORIES.map((c, i) => {
            const outils = OUTILS.filter((o) => o.categorie === c.id)
            const visibles = outils.filter((o) => !masquees.includes(o.id)).length
            return (
              <section key={c.id} className={`groupe ${c.id}`} aria-label={c.nom} style={{ animationDelay: `${i * 0.05}s` }}>
                <Bascule label={c.nom} aide={`${visibles} sur ${outils.length}`} valeur={visibles > 0} onChange={(v) => regler(outils.map((o) => o.id), v)} />
                {outils.map((o) => <Bascule key={o.id} label={o.titre} aide={o.accroche} valeur={!masquees.includes(o.id)} onChange={(v) => regler([o.id], v)} />)}
              </section>
            )
          })}
        </div>
      </main>
    </>
  )
}
