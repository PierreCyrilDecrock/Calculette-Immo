import { useState } from 'react'
import { VERIFIE_LE } from '../calc/baremes'
import { aRevoir, BAREMES, finDeVerification, finDuReleve, perimes } from '../calc/echeances'
import { mensualite } from '../calc/moteurs'
import type { CleSource } from '../calc/sources'
import { DUREES_MARCHE, type DureeMarche } from '../donnees'
import { aujourdhui, useEtat } from '../etat'
import { dateLongue, eur, pluriel, pourcent } from '../format'
import { INCERTITUDES } from '../incertitudes'
import { PointsAConfirmer } from '../ui/AConfirmer'
import { Pas } from '../ui/champs'
import { FenetreSource } from '../ui/Info'
import { Barre, Chevron } from './Barre'

const Repere = ({ retard }: { retard: boolean }) => <i className={retard ? 'repere revoir' : 'repere'}>{retard ? 'À revoir' : 'À jour'}</i>

export function Baremes({ jour = aujourdhui() }: { jour?: string }) {
  const { marche } = useEtat()
  const [source, setSource] = useState<CleSource | null>(null)
  const tauxARevoir = aRevoir(finDuReleve(marche.releve), jour)
  const total = perimes(marche.releve, jour).length
  const prochaine = [finDuReleve(marche.releve), finDeVerification(), ...BAREMES.map((b) => b.aRevoirLe)].filter((x) => x > jour).sort()[0]
  return (
    <div className="activite">
      <Barre titre="Taux et barèmes" retour="#reglages" vers="Retour aux réglages" />
      <main className="page baremes">
        <section className="bloc">
          <h2 className="etat">{total ? `${pluriel(total, 'barème')} à revoir` : 'Tout est à jour'}</h2>
          <p>{total ? 'Leur date de validité est dépassée : vérifiez-les avant de montrer un chiffre qui en dépend.' : `Prochain contrôle le ${dateLongue(prochaine)}.`}</p>
          {tauxARevoir && <a className="bouton large" href="#taux">Relever les taux du crédit</a>}
        </section>
        <section className="carte">
          <h2>Que vous pouvez modifier</h2>
          <a className="vers" href="#taux">
            <span><b>Taux du crédit</b><small>{DUREES_MARCHE.map((n) => pourcent(marche.taux[n])).join(' · ')}</small><small className="date"><Repere retard={tauxARevoir} />Relevés le {dateLongue(marche.releve)}</small></span><Chevron />
          </a>
        </section>
        <section className="carte">
          <h2>Règles officielles</h2>
          <p className="aide">Mises à jour avec l'application, après vérification des calculs. Touchez une règle pour voir sa source.</p>
          {BAREMES.map((b) => (
            <button key={b.id} type="button" className="vers" onClick={() => setSource(b.source)}>
              <span><b>{b.nom}</b><small>{b.valeur}</small><small className="date"><Repere retard={aRevoir(b.aRevoirLe, jour)} />{b.periode}</small></span><Chevron />
            </button>
          ))}
          <div className="vers">
            <span><b>Autres règles et données</b><small>Travaux, DPE, viager, Insee : à revérifier chaque année</small><small className="date"><Repere retard={aRevoir(finDeVerification(), jour)} />Vérifiées le {VERIFIE_LE}</small></span>
          </div>
        </section>
        <section className="carte">
          <h2>Points à confirmer</h2>
          <p className="aide">Ce que l'application ne peut pas trancher seule. La même pastille apparaît dans les calculettes concernées.</p>
          <PointsAConfirmer points={INCERTITUDES} />
        </section>
        <p className="aide">La mention « Estimation non contractuelle » et la date des barèmes figurent sur chaque résultat, présentation et PDF.</p>
      </main>
      {source && <FenetreSource cle={source} onFermer={() => setSource(null)} />}
    </div>
  )
}

export function Taux() {
  const { marche, releverTaux } = useEtat()
  const [taux, setTaux] = useState(marche.taux)
  const regler = (n: DureeMarche, sens: 1 | -1) => setTaux((t) => ({ ...t, [n]: Math.min(15, Math.max(0, Math.round((t[n] + sens * 0.05) * 100) / 100)) }))
  return (
    <div className="acheteur">
      <Barre titre="Taux du crédit" retour="#baremes" vers="Retour aux barèmes" />
      <main className="page baremes">
        <section className="carte">
          <h2>Taux moyens, hors assurance</h2>
          {DUREES_MARCHE.map((n) => (
            <div key={n} className="ligne taux">
              <span>{n} ans</span>
              <span>
                <Pas sens={-1} label={`Taux sur ${n} ans : moins 0,05 %`} disabled={taux[n] <= 0} onPas={() => regler(n, -1)} />
                <output>{pourcent(taux[n])}</output>
                <Pas sens={1} label={`Taux sur ${n} ans : plus 0,05 %`} disabled={taux[n] >= 15} onPas={() => regler(n, 1)} />
              </span>
            </div>
          ))}
        </section>
        <section className="bloc">
          <h2>Pour 250 000 € sur 25 ans</h2>
          <p className="grand">{eur(mensualite(250_000, taux[25], 25, 0.3).total)}</p>
          <p>par mois, avec une assurance à 0,30 %</p>
        </section>
        <section className="carte">
          <h2>Source</h2>
          <p>Meilleurtaux, baromètre mensuel. Relevé le {dateLongue(marche.releve)}.</p>
          <a className="lien" href="https://www.meilleurtaux.com/credit-immobilier/info-des-taux/" target="_blank" rel="noreferrer">Voir les taux du mois</a>
        </section>
        <a className="bouton large" href="#baremes" onClick={() => releverTaux(taux)}>Enregistrer à la date du jour</a>
        {marche.perso && <button type="button" className="lien" onClick={() => { releverTaux(null); location.hash = 'baremes' }}>Revenir aux taux de l'application</button>}
        <p className="aide">Le taux sur 25 ans sert de départ aux nouvelles simulations. Un taux réglé dans une fiche ne change pas, et les PDF déjà envoyés gardent les leurs.</p>
      </main>
    </div>
  )
}
