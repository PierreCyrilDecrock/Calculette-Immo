import { DEPARTEMENTS, TAUX_MOYENS } from '../calc/baremes'
import { tauxDepartement } from '../calc/moteurs'
import { useDossier } from '../dossier'
import { nombre, pourcent } from '../format'
import { Bascule, Curseur, Liste } from '../ui/champs'

export const Prix = ({ label = 'Prix affiché' }: { label?: string }) => {
  const { d, modifier } = useDossier()
  return <Curseur label={label} valeur={d.prix} onChange={(prix) => modifier({ prix })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
}

export const Apport = () => {
  const { d, modifier } = useDossier()
  return <Curseur label="Apport" valeur={d.apport} onChange={(apport) => modifier({ apport })} min={0} max={300_000} limite={20_000_000} pas={1_000} />
}

export function Pret() {
  const { d, modifier } = useDossier()
  const moyen = TAUX_MOYENS[d.duree]
  return (
    <>
      <Curseur label="Durée du prêt" valeur={d.duree} onChange={(duree) => modifier({ duree: Math.round(duree) })} min={5} max={25} pas={1} unite="ans" />
      <Curseur
        label="Taux du crédit" valeur={d.taux} onChange={(taux) => modifier({ taux })} min={0} max={7} limite={15} pas={0.05} unite="%" info="tauxCredit"
        aide={moyen !== undefined && Math.abs(moyen - d.taux) > 0.001 && (
          <button type="button" className="lien" onClick={() => modifier({ taux: moyen })}>
            Utiliser la moyenne de décembre 2026 sur {d.duree} ans : {pourcent(moyen)}
          </button>
        )}
      />
    </>
  )
}

export const Assurance = () => {
  const { d, modifier } = useDossier()
  return <Curseur label="Assurance emprunteur" valeur={d.assurance} onChange={(assurance) => modifier({ assurance })} min={0} max={1} limite={3} pas={0.01} unite="% / an" info="assurance" />
}

export function Departement() {
  const { d, modifier } = useDossier()
  return (
    <Liste
      label="Département du bien" info={d.neuf ? 'neuf' : 'droits'} valeur={d.dept} onChange={(dept) => modifier({ dept })}
      options={DEPARTEMENTS.map(([n, nom]) => [n, `${n} · ${nom}`])}
      aide={d.neuf ? undefined : `Part départementale : ${nombre(tauxDepartement(d.dept, d.primo))} %`}
    />
  )
}

export function NeufPrimo() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Bascule label="Logement neuf" info="neuf" aide="Vendu avec TVA par un promoteur" valeur={d.neuf} onChange={(neuf) => modifier({ neuf })} />
      <Bascule label="Premier achat" info="premierAchat" aide="Pas propriétaire de sa résidence principale depuis 2 ans" valeur={d.primo && !d.neuf} disabled={d.neuf} onChange={(primo) => modifier({ primo })} />
    </>
  )
}
