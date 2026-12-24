import { strategiePrix, type Scenario } from '../calc/vente'
import { useDossier, type Dossier } from '../dossier'
import { eur, eurSigne, nombre, pluriel } from '../format'
import { depensesDuDossier } from '../offres'
import { Bascule, Curseur, Plus } from '../ui/champs'
import { DepensesVendeur, Honoraires, Prix } from './communs'
import type { Outil } from './type'

/* ---------- Stratégie de prix ---------- */

export const strategie = (d: Dossier, plus: Partial<Parameters<typeof strategiePrix>[0]> = {}) => strategiePrix({
  prix: d.prix, ecartHaut: d.ecartHaut, ecartBas: d.ecartBas, baisse: d.prixHautBaisse, honoraires: d.honoraires, depenses: depensesDuDossier(d),
  haut: { jours: d.delaiHaut, negociation: d.negoHaut },
  juste: { jours: d.delaiJuste, negociation: d.negoJuste },
  bas: { jours: d.delaiBas, negociation: d.negoBas },
  ...plus,
})

const RYTHMES = [
  { titre: 'Prix haut', delai: 'delaiHaut', nego: 'negoHaut', info: 'decoteDelai' },
  { titre: 'Prix juste', delai: 'delaiJuste', nego: 'negoJuste', info: 'delaiVente' },
  { titre: 'Prix attractif', delai: 'delaiBas', nego: 'negoBas', info: 'decoteDelai' },
] as const

function ChampsStrategie() {
  const { d, modifier } = useDossier()
  return (
    <>
      <Prix label="Prix juste, au marché" />
      <Curseur label="Prix haut" valeur={d.ecartHaut} onChange={(ecartHaut) => modifier({ ecartHaut })} min={0} max={25} limite={50} pas={1} unite="% au-dessus" aide={`Soit ${eur(d.prix * (1 + d.ecartHaut / 100))} affichés`} />
      <Curseur label="Prix attractif" valeur={d.ecartBas} onChange={(ecartBas) => modifier({ ecartBas })} min={0} max={15} limite={30} pas={1} unite="% en dessous" aide={`Soit ${eur(d.prix * (1 - d.ecartBas / 100))} affichés`} />
      <Bascule label="Le prix haut doit baisser" aide="Il revient au prix juste avant de trouver preneur" valeur={d.prixHautBaisse} onChange={(prixHautBaisse) => modifier({ prixHautBaisse })} />
      {RYTHMES.map((r) => (
        <Plus key={r.titre} titre={`${r.titre} : ${pluriel(d[r.delai], 'jour')}, ${nombre(d[r.nego])} % négociés`}>
          <Curseur label={`${r.titre}, délai`} info={r.info} valeur={d[r.delai]} onChange={(n) => modifier({ [r.delai]: Math.round(n) })} min={1} max={500} limite={2_000} pas={1} unite="jours" aide="Jusqu'à l'accord avec l'acheteur" />
          <Curseur label={`${r.titre}, négociation`} info={r.info} valeur={d[r.nego]} onChange={(n) => modifier({ [r.nego]: n })} min={0} max={20} limite={40} pas={0.1} unite="%" aide="Sur le dernier prix affiché" />
        </Plus>
      ))}
      <Plus titre="Honoraires et dépenses du vendeur"><Honoraires /><DepensesVendeur /></Plus>
    </>
  )
}

const LIGNES: [string, (s: Scenario) => string][] = [
  ['Prix affiché au départ', (s) => eur(s.affiche)],
  ['Dernier prix affiché', (s) => eur(s.dernierPrix)],
  ['Prix signé, après négociation', (s) => eur(s.signe)],
  ["Délai jusqu'à l'accord", (s) => pluriel(s.jours, 'jour')],
  ['Net vendeur, honoraires déduits', (s) => eur(s.net)],
  ["Dépenses pendant l'attente", (s) => eur(s.depenses)],
]

function VisuelStrategie() {
  const { d } = useDossier()
  const s = strategie(d)
  const colonnes = [s.haut, s.juste, s.bas]
  const autre = strategie(d, { baisse: false }).haut.final
  return (
    <>
      <table className="scenarios">
        <thead><tr>{['Haut', 'Juste', 'Attractif'].map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
        {LIGNES.map(([nom, lire]) => (
          <tbody key={nom}>
            <tr><th colSpan={3} scope="rowgroup">{nom}</th></tr>
            <tr>{colonnes.map((c, i) => <td key={i}>{lire(c)}</td>)}</tr>
          </tbody>
        ))}
        <tbody className="final">
          <tr><th colSpan={3} scope="rowgroup">Net final</th></tr>
          <tr>{colonnes.map((c, i) => <td key={i}>{eur(c.final)}</td>)}</tr>
        </tbody>
      </table>
      {d.prixHautBaisse && d.ecartHaut > 0 && (
        <p className="alerte">
          S'il trouvait preneur sans baisser, dans le même délai, le prix haut laisserait {eur(autre)}, soit {eurSigne(autre - s.juste.final)} par rapport au prix juste. Les ventes comparables disent si c'est réaliste.
        </p>
      )}
    </>
  )
}

/** « 7 840 € de moins », « 1 200 € de plus » ou « autant ». */
const ecart = (n: number) => (Math.abs(n) < 0.5 ? 'autant' : `${eur(Math.abs(n))} de ${n > 0 ? 'plus' : 'moins'}`)

export const outilStrategie: Outil = {
  id: 'strategie-prix',
  titre: 'Stratégie de prix',
  accroche: 'Prix haut, juste ou attractif',
  categorie: 'vendeur',
  cles: ['prix', 'ecartHaut', 'ecartBas', 'prixHautBaisse', 'delaiHaut', 'delaiJuste', 'delaiBas', 'negoHaut', 'negoJuste', 'negoBas', 'honoraires', 'interets', 'chargesMois', 'fonciere'],
  resultat: (d) => {
    const s = strategie(d)
    const fait = (nom: string, c: Scenario) => ({ nom: `${nom} : ${eur(c.affiche)}, ${pluriel(c.jours, 'jour')}`, valeur: eur(c.final) })
    return {
      label: 'Net final au prix juste',
      valeur: s.juste.final,
      format: eur,
      phrase: `Avec ces hypothèses, partir du prix haut vous laisserait ${ecart(s.haut.final - s.juste.final)}, et du prix attractif ${ecart(s.bas.final - s.juste.final)}.`,
      faits: [fait('Prix haut', s.haut), fait('Prix juste', s.juste), fait('Prix attractif', s.bas)],
    }
  },
  Champs: ChampsStrategie,
  Visuel: VisuelStrategie,
  sources: ['delaiVente', 'decoteDelai'],
  titreVisuel: 'Trois prix de départ, trois arrivées',
  note: "Net final : prix signé, moins les honoraires et les dépenses jusqu'à l'accord. Avant remboursement du crédit et impôt éventuel sur la plus-value. Les prix du marché sont supposés stables, et les mois entre l'accord et la signature chez le notaire, communs aux trois scénarios, ne sont pas comptés. Les délais et la négociation sont des hypothèses, pas des prévisions.",
}
