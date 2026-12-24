import { DEPARTEMENTS, DPE, type Dpe } from '../calc/baremes'
import { tauxDepartement } from '../calc/moteurs'
import type { CleSource } from '../calc/sources'
import type { DureeMarche } from '../donnees'
import { estRecu, EXONERATIONS, type Exoneration } from '../cession'
import { useDossier } from '../dossier'
import { useEtat } from '../etat'
import { moisAnnee, nombre, pourcent } from '../format'
import { Bascule, Choix, Curseur, Liste } from '../ui/champs'

export const Prix = ({ label = 'Prix affiché' }: { label?: string }) => {
  const { d, modifier } = useDossier()
  return <Curseur label={label} valeur={d.prix} onChange={(prix) => modifier({ prix })} min={50_000} max={1_000_000} limite={20_000_000} pas={1_000} />
}

const VALEUR_DEPART = { achat: "Prix d'achat", heritage: 'Valeur dans la succession', donation: 'Valeur dans la donation' }

/** Prix ou valeur de départ de la plus-value, et frais payés quand le bien a été reçu. */
export function OrigineDuBien() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Choix label="Origine du bien" info="forfaitsPV" valeur={d.origine} onChange={(origine) => modifier({ origine })} options={[['achat', 'Achat'], ['heritage', 'Héritage'], ['donation', 'Donation']]} />
      <Curseur label={VALEUR_DEPART[d.origine]} valeur={d.achat} onChange={(achat) => modifier({ achat })} min={0} max={1_000_000} limite={20_000_000} pas={1_000} />
      {estRecu(d) && <Curseur label="Droits et frais payés" valeur={d.fraisAcquisition} onChange={(fraisAcquisition) => modifier({ fraisAcquisition })} min={0} max={100_000} limite={2_000_000} pas={500} aide="Pour ce bien, avec justificatifs. Mettez 0 s'il n'y en a pas" />}
    </>
  )
}

export function AutresCas() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Liste label="Exonération" info="exonerations" valeur={d.exoneration} onChange={(v) => modifier({ exoneration: v as Exoneration })} options={Object.entries(EXONERATIONS).map(([v, e]) => [v, e.nom])} aide={EXONERATIONS[d.exoneration].condition} />
      <Curseur label="Amortissements déjà déduits" info="repriseAmortissements" valeur={d.amortissementsDeduits} onChange={(amortissementsDeduits) => modifier({ amortissementsDeduits })} min={0} max={200_000} limite={5_000_000} pas={500} aide="Bien loué en meublé au réel : montant des déclarations, sans les meubles" />
    </>
  )
}

/** Ce que le bien coûte à son propriétaire tant qu'il n'est pas vendu. */
export function DepensesVendeur() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Intérêts et assurance du crédit" valeur={d.interets} onChange={(interets) => modifier({ interets })} min={0} max={2_000} limite={20_000} pas={10} unite="€ / mois" aide="Sans le capital remboursé, qui reste acquis au vendeur" />
      <Curseur label="Charges et entretien" valeur={d.chargesMois} onChange={(chargesMois) => modifier({ chargesMois })} min={0} max={1_000} limite={10_000} pas={10} unite="€ / mois" />
      <Curseur label="Taxe foncière" valeur={d.fonciere} onChange={(fonciere) => modifier({ fonciere })} min={0} max={6_000} limite={50_000} pas={50} unite="€ / an" />
    </>
  )
}

export const Honoraires = () => {
  const { d, modifier } = useDossier()
  return <Curseur label="Honoraires" valeur={d.honoraires} onChange={(honoraires) => modifier({ honoraires })} min={0} max={12} limite={20} pas={0.1} unite="%" />
}

export const Apport = () => {
  const { d, modifier } = useDossier()
  return <Curseur label="Apport" valeur={d.apport} onChange={(apport) => modifier({ apport })} min={0} max={300_000} limite={20_000_000} pas={1_000} />
}

export function Pret() {
  const { d, modifier } = useDossier()
  const { marche } = useEtat()
  const moyen: number | undefined = marche.taux[d.duree as DureeMarche]
  return (
    <>
      <Curseur label="Durée du prêt" valeur={d.duree} onChange={(duree) => modifier({ duree: Math.round(duree) })} min={5} max={25} pas={1} unite="ans" />
      <Curseur
        label="Taux du crédit" valeur={d.taux} onChange={(taux) => modifier({ taux })} min={0} max={7} limite={15} pas={0.05} unite="%" info="tauxCredit"
        aide={moyen !== undefined && Math.abs(moyen - d.taux) > 0.001 && (
          <button type="button" className="lien" onClick={() => modifier({ taux: moyen })}>
            Utiliser la moyenne de {moisAnnee(marche.releve)} sur {d.duree} ans : {pourcent(moyen)}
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

export function TypeBien() {
  const { d, modifier } = useDossier()
  return <Choix label="Type de bien" valeur={d.typeBien} onChange={(typeBien) => modifier({ typeBien })} options={[['appartement', 'Appartement'], ['maison', 'Maison']]} />
}

export function ClasseDpe({ champ, label, info }: { champ: 'dpe' | 'dpeActuel' | 'dpeVise'; label: string; info?: CleSource }) {
  const { d, modifier } = useDossier()
  return <Choix label={label} info={info} valeur={d[champ]} onChange={(v: Dpe) => modifier({ [champ]: v })} options={DPE.map((c) => [c, c])} />
}

/** Revenu fiscal et composition du foyer, communs au PTZ et aux aides à la rénovation. */
export function Foyer() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Revenu fiscal de référence" valeur={d.revenuFiscal} onChange={(revenuFiscal) => modifier({ revenuFiscal })} min={0} max={150_000} limite={5_000_000} pas={500} unite="€ / an" aide="Il figure sur l'avis d'impôt" />
      <Curseur label="Personnes dans le foyer" valeur={d.personnes} onChange={(n) => modifier({ personnes: Math.round(n) })} min={1} max={8} limite={15} pas={1} unite="" />
    </>
  )
}

export function FraisBancaires() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Curseur label="Garantie du prêt" info="garantie" valeur={d.garantie} onChange={(garantie) => modifier({ garantie })} min={0} max={3} pas={0.1} unite="%" aide="Ordre de grandeur pour une caution : 1,3 % du prêt" />
      <Curseur label="Frais de dossier" valeur={d.fraisDossier} onChange={(fraisDossier) => modifier({ fraisDossier })} min={0} max={3_000} limite={50_000} pas={50} />
    </>
  )
}
