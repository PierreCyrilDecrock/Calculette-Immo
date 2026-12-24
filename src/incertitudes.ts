import type { Dossier } from './dossier'
import { offresDuDossier } from './offres'

/** Un point que l'application ne peut pas trancher seule, et la personne qui le peut. */
export interface Incertitude {
  id: string
  /** Complète « À confirmer par… ». */
  par: string
  sujet: string
  detail: string
  /** Calculettes où la pastille s'affiche. */
  outils: string[]
  /** Cas concernés ; absent quand le point vaut toujours. */
  quand?: (d: Dossier) => boolean
}

const NOTAIRE = 'un notaire'
const COMPTABLE = 'un expert-comptable'
const COURTIER = 'un courtier'
const VOUS = 'vous'
const VENTE = ['plus-value', 'solde-vente']
const taxable = (d: Dossier) => !d.residencePrincipale

/** À retirer d'ici dès qu'un point est confirmé, ou que la règle est intégrée au calcul. */
export const INCERTITUDES: Incertitude[] = [
  {
    id: 'parts', par: NOTAIRE, sujet: 'Part de chaque vendeur', outils: VENTE, quand: (d) => taxable(d) && d.exoneration === 'aucune' && d.cedants > 1,
    detail: "Les vendeurs sont supposés à parts égales, sans usufruit. Des parts inégales changent la surtaxe et l'exonération jusqu'à 15 000 €.",
  },
  {
    id: 'bienRecu', par: NOTAIRE, sujet: 'Bien hérité ou reçu en donation', outils: VENTE, quand: (d) => taxable(d) && d.origine !== 'achat',
    detail: "La valeur de départ est celle déclarée à l'époque. Les frais retenus sont les droits et les frais de notaire payés pour ce bien, justificatifs à l'appui.",
  },
  {
    id: 'exoneration', par: NOTAIRE, sujet: "Conditions de l'exonération", outils: VENTE, quand: (d) => taxable(d) && d.exoneration !== 'aucune',
    detail: "L'application affiche un impôt nul sans vérifier les conditions de revenus, de délai et de réemploi du prix.",
  },
  {
    id: 'reprise', par: COMPTABLE, sujet: 'Amortissements du meublé', outils: VENTE, quand: (d) => taxable(d) && d.amortissementsDeduits > 0,
    detail: "Le montant à reprendre vient des déclarations. Celui des meubles n'est pas à compter, et certaines résidences avec services échappent à la règle.",
  },
  {
    id: 'evolution', par: VOUS, sujet: 'Évolution des prix', outils: ['cout-attente'],
    detail: "Le départ, −1,2 % par an, est la moyenne nationale de l'Insee sur un an. Ajustez-le avec les ventes récentes du secteur.",
  },
  {
    id: 'rythme', par: VOUS, sujet: 'Délais et négociation', outils: ['strategie-prix'],
    detail: "Aucun barème ne donne le délai d'une vente selon son prix. Les départs viennent d'un réseau et d'une agence, et le délai du prix haut est une hypothèse. Remplacez-les par vos ventes récentes : ils servent ensuite pour tous vos clients.",
  },
  {
    id: 'solidite', par: VOUS, sujet: "Solidité d'une offre", outils: ['comparer-offres'],
    detail: "Il n'existe pas de barème officiel. Le niveau vient du point le plus faible parmi quatre : justificatif de financement, effort, apport et bien à vendre. Les seuils de 33 % d'effort et de 10 % d'apport sont des repères.",
  },
  {
    id: 'acheteur', par: COURTIER, sujet: "Dossier de l'acheteur", outils: ['comparer-offres'], quand: (d) => offresDuDossier(d).some((o) => o.financement !== 'comptant'),
    detail: "L'effort est calculé avec votre taux, votre durée et un seul crédit immobilier. Seule la banque de l'acheteur connaît son dossier et peut accorder le prêt.",
  },
  {
    id: 'offreAuPrix', par: NOTAIRE, sujet: 'Offre au prix affiché', outils: ['comparer-offres'], quand: (d) => offresDuDossier(d).some((o) => o.prix >= d.prix),
    detail: "Une offre atteint le prix affiché. Le vendeur reste en général libre de la refuser, mais certains mandats donnent le pouvoir de vendre en son nom : relisez le mandat avant de répondre.",
  },
  {
    id: 'evolutionLongue', par: VOUS, sujet: 'Évolution des prix sur la durée', outils: ['acheter-louer'],
    detail: 'Le calcul part de prix stables. Le résultat y est très sensible : comparez une baisse et une hausse avant de conclure.',
  },
  {
    id: 'ajustements', par: VOUS, sujet: "Ajustements de l'estimation", outils: ['estimation'],
    detail: "Les pourcentages viennent d'une seule agence et s'additionnent. Comparez-les à vos propres ventes.",
  },
  {
    id: 'dpeElectrique', par: 'un diagnostiqueur', sujet: "DPE d'un logement chauffé à l'électricité", outils: ['estimation', 'travaux-dpe'],
    detail: "Le coefficient de l'électricité passe de 1,9 à 1,7 le 1er janvier 2027. Le logement peut gagner une classe sans travaux : demandez l'étiquette à jour.",
  },
  {
    id: 'debours', par: NOTAIRE, sujet: 'Formalités et débours', outils: ['frais-notaire', 'budget-total', 'rachat-soulte'],
    detail: 'Les 1 200 € sont un ordre de grandeur. Deux ou trois décomptes récents du secteur permettraient de le régler.',
  },
  {
    id: 'mobilier', par: NOTAIRE, sujet: 'Mobilier déduit du prix', outils: ['frais-notaire', 'budget-total'], quand: (d) => d.mobilier > 0,
    detail: "Le calcul retire aussi le mobilier de la base des honoraires du notaire. Aucune source officielle trouvée ne le confirme.",
  },
  {
    id: 'local', par: NOTAIRE, sujet: 'Règles propres au département', quand: (d) => d.dept === '14' || d.dept.startsWith('97'),
    outils: ['frais-notaire', 'budget-total', 'capacite-emprunt', 'variation-taux', 'pret-relais', 'rentabilite', 'acheter-louer'],
    detail: "Un abattement existe dans une partie du Calvados, et la TVA comme les tarifs diffèrent en outre-mer. L'application ne les compte pas.",
  },
  {
    id: 'banque', par: COURTIER, sujet: 'Garantie et frais de dossier', outils: ['capacite-emprunt', 'budget-total', 'variation-taux', 'acheter-louer'],
    detail: 'Le départ est de 1,3 % du prêt et 1 000 € de dossier, pour une caution. Une hypothèque coûte autrement, et chaque banque a ses tarifs.',
  },
  {
    id: 'usure', par: COURTIER, sujet: "Taux d'usure et durée", outils: ['capacite-emprunt', 'mensualites'],
    detail: "Une banque ne peut pas dépasser, tous frais compris, 4,73 % de 10 à moins de 20 ans et 5,53 % à partir de 20 ans, au 1er janvier 2027. L'application ne le vérifie pas, ni le différé possible dans le neuf.",
  },
  {
    id: 'ptz2027', par: COURTIER, sujet: 'Prêt à taux zéro en 2027', outils: ['pret-taux-zero'],
    detail: "Le budget 2027, adopté mais pas encore promulgué, prolonge le prêt jusqu'en 2030 et l'ouvre aux moins de 35 ans dans l'ancien des zones A et B1 à partir du 1er avril 2027. Le calcul garde les règles de 2026.",
  },
  {
    id: 'relais', par: COURTIER, sujet: 'Conditions du relais', outils: ['pret-relais'],
    detail: "La part avancée, le taux et la prise en compte de la mensualité actuelle changent d'une banque à l'autre.",
  },
  {
    id: 'aides2027', par: 'un conseiller France Rénov’', sujet: "MaPrimeRénov' en 2027", outils: ['travaux-dpe'],
    detail: "Les plafonds de revenus sont ceux de 2026. Depuis le 1er septembre 2026, une maison qui garde un chauffage au gaz n'a plus droit à l'aide : l'application ne le demande pas.",
  },
  {
    id: 'loyers2027', par: COMPTABLE, sujet: 'Règles des loyers en 2027', outils: ['comparatif-fiscal'],
    detail: "Le budget 2027, pas encore promulgué, limite l'amortissement du meublé à 2,5 % par an et 10 000 € par foyer. Le plafond de déficit foncier, doublé à 21 400 € pour certains travaux énergétiques, n'est pas compté non plus.",
  },
  {
    id: 'comptabilite', par: COMPTABLE, sujet: 'Comptabilité et statut du loueur', outils: ['comparatif-fiscal'],
    detail: "Le même coût de comptabilité sert au meublé et à la SCI, dont les obligations sont plus lourdes. Au-delà de 23 000 € de recettes supérieures aux autres revenus du foyer, le loueur en meublé devient professionnel et ses règles changent.",
  },
  {
    id: 'commune', par: 'la mairie', sujet: 'Règles de la commune', outils: ['courte-duree'],
    detail: "Enregistrement, changement d'usage et nombre de nuits dépendent de la commune. L'application ne les connaît pas.",
  },
  {
    id: 'marchand', par: COMPTABLE, sujet: 'Marchand de biens', outils: ['achat-revente'], quand: (d) => d.marchand,
    detail: "Les droits réduits viennent d'un cabinet, pas d'un texte officiel. Le régime de TVA et l'impôt sur les bénéfices dépendent de l'opération.",
  },
  {
    id: 'requalification', par: NOTAIRE, sujet: 'Revente rapide par un particulier', outils: ['achat-revente'], quand: (d) => !d.marchand,
    detail: "Des reventes répétées peuvent être requalifiées en activité professionnelle, avec un autre impôt. Les travaux ne se déduisent que sous conditions.",
  },
  {
    id: 'viager', par: NOTAIRE, sujet: 'Rente et décote', outils: ['viager'],
    detail: "Pour une femme de 75 ans et un bien de 300 000 €, l'application donne 669 € de rente, contre environ 610 € avec le barème Daubry, qui retient une vie plus longue.",
  },
  {
    id: 'soulte', par: NOTAIRE, sujet: 'Comptes entre les personnes', outils: ['rachat-soulte'],
    detail: "Des apports inégaux, un crédit remboursé par un seul ou une indemnité d'occupation changent la soulte.",
  },
  {
    id: 'liberatoire', par: COMPTABLE, sujet: 'Droit au versement libératoire', outils: ['commission-nette', 'objectif-annuel'], quand: (d) => d.versementLiberatoire,
    detail: "L'option dépend du revenu fiscal du foyer : 29 579 € par part au plus pour 2027. L'application ne le vérifie pas.",
  },
  {
    id: 'ratios', par: VOUS, sujet: 'Ratios commerciaux', outils: ['objectif-annuel'],
    detail: 'Une vente pour deux mandats et 12 visites par vente sont des exemples. Prenez vos douze derniers mois.',
  },
]

export const incertitudesDe = (outil: string, d: Dossier) => INCERTITUDES.filter((i) => i.outils.includes(outil) && (!i.quand || i.quand(d)))
