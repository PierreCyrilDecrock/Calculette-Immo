/** D'où vient chaque chiffre de l'application. Affiché dans les infobulles. */
export interface Source {
  titre: string
  /** La règle, dans nos mots. */
  regle: string
  /** Citation exacte de la page, quand elle existe. */
  extrait?: string
  /** Absent pour une estimation ou une convention de calcul. */
  lien?: { nom: string; url: string }
}

export const SOURCES = {
  cotisations: {
    titre: 'Cotisations sociales en BNC',
    regle: "Un agent commercial relève en général des BNC. En micro-entreprise, une activité libérale non réglementée paie 25,6 % de ses recettes depuis le 1er janvier 2026, contre 24,6 % en 2025. S'y ajoutent 0,2 % de formation et, avec l'option, 2,2 % d'impôt.",
    lien: { nom: 'Service-Public Entreprendre, fiche F36232', url: 'https://entreprendre.service-public.gouv.fr/vosdroits/F36232' },
  },
  formation: {
    titre: 'Formation professionnelle',
    regle: "La contribution est de 0,2 % des recettes pour les professions libérales. Elle s'ajoute aux cotisations.",
    lien: { nom: "Ministère de l'Économie", url: 'https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales' },
  },
  impotMicro: {
    titre: 'Impôt en micro-entreprise',
    regle: "Avec le versement libératoire, l'impôt est de 2,2 % des recettes en BNC, sous condition de revenu fiscal du foyer. Sinon, il se calcule au barème après un abattement de 34 %.",
    lien: { nom: 'Impôts.gouv, régimes des petites entreprises 2026 (PDF)', url: 'https://www.impots.gouv.fr/sites/default/files/media/3_Documentation/depliants/pro_fiche_regimes_reserves_aux_petites_entreprises_2026.pdf' },
  },
  plafondMicro: {
    titre: 'Plafond de la micro-entreprise',
    regle: 'Le plafond de recettes est de 83 600 € par an pour une activité libérale.',
    lien: { nom: 'Service-Public Entreprendre, fiche F23267', url: 'https://entreprendre.service-public.gouv.fr/vosdroits/F23267' },
  },
  seuilTVA: {
    titre: 'Franchise de TVA',
    regle: 'Pour les services, la TVA est due au-delà de 37 500 € de recettes annuelles, ou immédiatement au-delà de 41 250 €.',
    lien: { nom: 'Service-Public Entreprendre, fiche F21746', url: 'https://entreprendre.service-public.gouv.fr/vosdroits/F21746' },
  },
  impotPV: {
    titre: 'Impôt sur la plus-value',
    regle: "19 % d'impôt sur le revenu et 17,2 % de prélèvements sociaux, après abattement selon la durée de détention : exonération d'impôt après 22 ans, et de prélèvements sociaux après 30 ans.",
    extrait: "est imposée à l'impôt sur le revenu au taux de 19 %",
    lien: { nom: 'Service-Public, fiche F10864', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864' },
  },
  forfaitsPV: {
    titre: "Forfaits d'achat et de travaux",
    regle: "Sans justificatif, on ajoute au prix d'achat 7,5 % de frais et, après 5 ans de détention, 15 % de travaux.",
    extrait: "pour un forfait de 15 % du prix d'achat, si le bien est détenu depuis plus de 5 ans",
    lien: { nom: 'Service-Public, fiche F10864', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864' },
  },
  surtaxe: {
    titre: 'Surtaxe sur les plus-values élevées',
    regle: "Au-delà de 50 000 € de plus-value imposable par vendeur, une taxe de 2 % à 6 % s'ajoute. Elle s'apprécie sur la part de chaque vendeur, y compris pour un couple marié.",
    lien: { nom: 'Bulletin officiel des finances publiques (PDF)', url: 'https://bofip.impots.gouv.fr/export/pdf/16801' },
  },
  droits: {
    titre: 'Droits de mutation',
    regle: "La part départementale est de 5 % dans la plupart des départements, 4,5 % dans onze d'entre eux et 3,8 % dans l'Indre. S'y ajoutent 1,20 % pour la commune et 2,37 % de la part départementale pour l'État. Certains abattements locaux ne sont pas comptés, comme dans les zones rurales du Calvados.",
    lien: { nom: 'Impôts.gouv, taux applicables au 1er juin 2026 (PDF)', url: 'https://www.impots.gouv.fr/sites/default/files/media/1_metier/3_partenaire/notaires/dmto/dmto_2026-06.pdf' },
  },
  premierAchat: {
    titre: 'Premier achat',
    regle: "La hausse à 5 % ne s'applique pas à l'achat d'une première résidence principale : le taux reste de 4,5 % au plus. La Savoie descend à 4 %. Il faut ne pas avoir été propriétaire de sa résidence principale depuis 2 ans. Le notaire vérifie les conditions.",
    lien: { nom: 'Impôts.gouv, taux applicables au 1er juin 2026 (PDF)', url: 'https://www.impots.gouv.fr/sites/default/files/media/1_metier/3_partenaire/notaires/dmto/dmto_2026-06.pdf' },
  },
  neuf: {
    titre: 'Logement neuf',
    regle: 'Pour un logement vendu avec TVA par un professionnel, les droits tombent à 0,715 % du prix hors taxes.',
    lien: { nom: 'Impôts.gouv, achat dans le neuf', url: 'https://www.impots.gouv.fr/particulier/achat-dans-le-neuf' },
  },
  emoluments: {
    titre: 'Rémunération du notaire',
    regle: "Le tarif est réglementé, par tranches : 3,870 % jusqu'à 6 500 €, 1,596 % jusqu'à 17 000 €, 1,064 % jusqu'à 60 000 €, puis 0,799 %. La TVA de 20 % s'ajoute. Ce tarif est maintenu jusqu'au 29 février 2028.",
    lien: { nom: 'Notaires Fourez, barème détaillé', url: 'https://fourez.notaires.fr/informations-et-conseils/comment-calculer-les-frais-d-acquisition-pour-un-bien-neuf-ou-en-vefa/1430' },
  },
  debours: {
    titre: 'Formalités et débours',
    regle: "C'est une estimation : 1 200 € pour un dossier courant, plus 0,10 % de contribution de sécurité immobilière. Le montant réel dépend du dossier.",
    extrait: 'prévoyez entre 1 000 € et 1 500 €',
    lien: { nom: 'Notaires Fourez, à Pont-Audemer', url: 'https://fourez.notaires.fr/informations-et-conseils/comment-calculer-les-frais-d-acquisition-pour-un-bien-neuf-ou-en-vefa/1430' },
  },
  effort: {
    titre: "Limite d'endettement",
    regle: 'Les mensualités, assurance comprise, ne doivent pas dépasser 35 % des revenus, sur 25 ans au maximum. Les banques peuvent y déroger pour 20 % de leurs nouveaux crédits.',
    extrait: 'ne doit pas excéder 35 %',
    lien: { nom: 'Haut Conseil de stabilité financière', url: 'https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers' },
  },
  tauxCredit: {
    titre: 'Taux moyens du crédit',
    regle: 'Moyennes négociées en décembre 2026 : 3,55 % sur 15 ans, 3,80 % sur 20 ans et 3,90 % sur 25 ans. Le taux obtenu dépend du dossier et de la banque.',
    lien: { nom: 'Meilleurtaux, baromètre de décembre 2026', url: 'https://www.meilleurtaux.com/credit-immobilier/info-des-taux/' },
  },
  garantie: {
    titre: 'Garantie du prêt',
    regle: "C'est une estimation, fondée sur une caution Crédit Logement : 2 660 € au départ pour 200 000 € empruntés, soit 1,3 %. Une partie est rendue en fin de prêt.",
    lien: { nom: 'Cafpi, frais de garantie', url: 'https://www.cafpi.fr/credit-immobilier/garanties/optimisez-les-frais-de-garantie-de-votre-pret-immobilier' },
  },
  assurance: {
    titre: 'Assurance emprunteur',
    regle: "0,30 % par an est une valeur d'exemple, pas un barème. Le taux dépend de l'âge, de la santé et du contrat : remplacez-le par celui du devis.",
  },
  evolution: {
    titre: 'Évolution des prix',
    regle: "C'est votre hypothèse, pas une donnée officielle. La valeur de départ, −3 % par an, sert d'exemple. Appuyez-vous sur les ventes récentes du secteur.",
  },
} satisfies Record<string, Source>

export type CleSource = keyof typeof SOURCES
