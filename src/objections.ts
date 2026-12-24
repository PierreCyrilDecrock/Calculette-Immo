import { EVOLUTION_PRIX } from './calc/baremes'
import { netVendeur } from './calc/moteurs'
import { compenserHonoraires, hausseNecessaire } from './calc/vente'
import type { Dossier } from './dossier'
import { eur, nombre, pluriel, pourcent } from './format'
import { depensesDuDossier } from './offres'
import { impact } from './tools/mandat'
import { strategie } from './tools/strategie'
import { attente } from './tools/vendeur'

export interface Reponse {
  label: string
  valeur: string
  /** Ce que l'on peut dire au vendeur, chiffres à l'appui. */
  phrase: string
  faits: { nom: string; valeur: string }[]
}

export interface Objection {
  id: string
  /** Les mots du vendeur. */
  titre: (d: Dossier) => string
  /** Chiffres sans lesquels la réponse reposerait sur l'exemple de départ. */
  requis: (keyof Dossier)[]
  reponse: (d: Dossier) => Reponse
  /** Pour relancer la discussion. */
  question: string
  /** Le chiffre à régler pendant l'échange. */
  reglage?: 'mois' | 'surenchere' | 'honorairesConcurrent'
  /** Calculette qui détaille la réponse. */
  outil: string
}

const DEPENSES: (keyof Dossier)[] = ['prix', 'interets', 'chargesMois', 'fonciere']
const taux = (n: number) => pourcent(n)
const evolution = (e: number) => (e < 0 ? `une baisse des prix de ${nombre(-e)} % par an` : e > 0 ? `une hausse des prix de ${nombre(e)} % par an` : 'des prix stables')

export const OBJECTIONS: Objection[] = [
  {
    id: 'pas-presse', titre: () => 'Je ne suis pas pressé.', requis: DEPENSES, reglage: 'mois', outil: 'cout-attente',
    question: 'Qu’est-ce qui vous ferait vendre plus tôt : un prix, une date, un prochain logement ?',
    reponse: (d) => {
      const c = attente(d)
      const duree = pluriel(d.mois, 'mois')
      const faits = [
        { nom: 'Par mois', valeur: eur(Math.abs(c.total) / d.mois) },
        { nom: 'Dont dépenses du bien', valeur: eur(c.credit + c.charges + c.fonciere) },
        { nom: c.valeur >= 0 ? 'Dont baisse de valeur du bien' : 'Moins la hausse de valeur du bien', valeur: eur(Math.abs(c.valeur)) },
      ]
      return c.total >= 0
        ? {
          label: `${duree} d'attente vous coûteraient`, valeur: eur(c.total), faits,
          phrase: `Prenez le temps de choisir, en sachant ce qu'il coûte. Avec ${evolution(d.evolution)}, vendre à ${eur(d.prix - c.total)} aujourd'hui vous laisse autant que vendre dans ${duree}.`,
        }
        : { label: `${duree} d'attente vous rapporteraient`, valeur: eur(-c.total), faits, phrase: `Avec ${evolution(d.evolution)}, attendre rapporte plus que cela ne coûte. Tout dépend de cette hypothèse : les ventes récentes du secteur la confirment-elles ?` }
    },
  },
  {
    id: 'autre-agence', titre: (d) => `L'agence d'à côté m'en donne ${eur(d.surenchere)} de plus.`, requis: [...DEPENSES, 'honoraires', 'dept'], reglage: 'surenchere', outil: 'strategie-prix',
    question: 'Sur quelles ventes signées récemment cette estimation s’appuie-t-elle ?',
    reponse: (d) => {
      const s = strategie(d, { ecartHaut: (d.surenchere / d.prix) * 100, baisse: true })
      const perte = s.juste.final - s.haut.final
      const gain = netVendeur(d.surenchere, d.honoraires, false).net
      const acheteurs = Math.abs(impact({ ...d, prixCompare: d.prix + d.surenchere }).variation)
      const faits = [
        { nom: 'Gain net, si un acheteur les paie', valeur: eur(gain) },
        { nom: 'Acheteurs capables de suivre', valeur: `${acheteurs >= 0.5 ? '−\u00a0' : ''}${nombre(Math.round(acheteurs))}\u00a0%` },
        { nom: "Jours d'attente en plus", valeur: nombre(d.delaiHaut - d.delaiJuste) },
      ]
      return perte > 0
        ? {
          label: 'Si le prix doit ensuite baisser, vous perdez', valeur: eur(perte), faits,
          phrase: `Une estimation n'est pas une offre. Ces ${eur(d.surenchere)} vous laisseraient ${eur(gain)} si un acheteur les payait. S'il faut revenir à ${eur(d.prix)} après des mois sans offre, vous toucheriez ${eur(perte)} de moins qu'en partant du bon prix.`,
        }
        : {
          label: 'Gain net, si un acheteur les paie', valeur: eur(gain), faits: faits.slice(1),
          phrase: `Avec ces délais et ces marges de négociation, partir plus haut puis baisser ne ferait rien perdre. Reste à savoir si un acheteur peut payer ${eur(d.prix + d.surenchere)}.`,
        }
    },
  },
  {
    id: 'honoraires', titre: () => 'Vos honoraires sont trop chers.', requis: ['prix', 'honoraires'], reglage: 'honorairesConcurrent', outil: 'net-vendeur',
    question: 'Que comprend l’autre proposition : photos, diffusion, visites, vérification des acheteurs, suivi jusqu’à l’acte ?',
    reponse: (d) => {
      const c = compenserHonoraires(d.prix, d.honoraires, d.honorairesConcurrent)
      const faits = [
        { nom: "Écart d'honoraires", valeur: eur(Math.abs(c.ecart)) },
        { nom: `Net vendeur à ${nombre(d.honoraires)} %`, valeur: eur(netVendeur(d.prix, d.honoraires, false).net) },
        { nom: `Net vendeur à ${nombre(d.honorairesConcurrent)} %`, valeur: eur(c.net) },
      ]
      return c.ecart > 0
        ? {
          label: "Hausse du prix de vente qui efface l'écart", valeur: taux(c.hausse), faits,
          phrase: `À ${nombre(d.honorairesConcurrent)} %, vous gardez ${eur(c.ecart)} de plus si le bien se vend au même prix. Vendu à ${eur(c.prixEgal)} avec moi, au lieu de ${eur(d.prix)}, il vous laisse exactement autant.`,
        }
        : { label: "Écart d'honoraires en votre faveur", valeur: eur(Math.abs(c.ecart)), faits: faits.slice(1), phrase: `À ${nombre(d.honorairesConcurrent)} %, l'autre proposition ne vous laisse pas plus que la mienne, à ${nombre(d.honoraires)} %.` }
    },
  },
  {
    id: 'seul', titre: () => 'Je vais vendre seul.', requis: ['prix', 'honoraires'], outil: 'net-vendeur',
    question: 'Comment vérifierez-vous qu’un acheteur peut financer le bien ?',
    reponse: (d) => {
      const v = netVendeur(d.prix, d.honoraires, false)
      return {
        label: "Prix de vente seul qui efface l'économie", valeur: eur(v.net),
        phrase: `Au même prix, vendre seul vous ferait garder ${eur(v.honoraires)}. Cette économie disparaît si le bien part ${nombre(d.honoraires)} % moins cher, à ${eur(v.net)}, sans compter votre temps pour l'annonce, les visites et le suivi du dossier.`,
        faits: [
          { nom: 'Honoraires économisés', valeur: eur(v.honoraires) },
          { nom: 'Baisse qui les efface', valeur: `${nombre(d.honoraires)}\u00a0%` },
          { nom: 'Négociation retenue au prix juste', valeur: `${nombre(d.negoJuste)}\u00a0%` },
        ],
      }
    },
  },
  {
    id: 'hausse', titre: () => "J'attends que les prix remontent.", requis: DEPENSES, reglage: 'mois', outil: 'cout-attente',
    question: 'Et le prix de votre prochain logement, s’il monte lui aussi ?',
    reponse: (d) => {
      const h = hausseNecessaire(d.prix, depensesDuDossier(d), d.mois)
      const duree = pluriel(d.mois, 'mois')
      return {
        label: `Hausse nécessaire en ${duree}`, valeur: taux(h.hausse),
        phrase: h.cout > 0
          ? `En ${duree}, le bien vous coûte ${eur(h.cout)}. Les prix doivent donc monter de ${taux(h.hausse)} pour que l'attente ne vous coûte rien. Sur un an, l'Insee mesure ${evolution(EVOLUTION_PRIX).replace(' par an', '')} pour toute la France.`
          : 'Le bien ne vous coûte rien chaque mois : attendre ne fait perdre que si les prix baissent.',
        faits: [
          { nom: 'Soit, par an', valeur: taux(h.parAn) },
          { nom: 'Prix à atteindre', valeur: eur(d.prix + h.cout) },
          { nom: `Dépenses en ${duree}`, valeur: eur(h.cout) },
        ],
      }
    },
  },
]
