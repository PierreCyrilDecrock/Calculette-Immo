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
    regle: "Sans justificatif, on ajoute au prix d'achat 7,5 % de frais et, après 5 ans de détention, 15 % de travaux. Le forfait de 7,5 % ne vaut pas pour un bien hérité ou reçu en donation : seuls les droits et frais payés comptent.",
    extrait: "pour un forfait de 15 % du prix d'achat, si le bien est détenu depuis plus de 5 ans",
    lien: { nom: 'Service-Public, fiche F10864', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864' },
  },
  exonerations: {
    titre: 'Autres exonérations de plus-value',
    regle: "Première vente d'un logement pour acheter sa résidence principale sous 24 mois, retraités et invalides aux revenus modestes, entrée en Ehpad depuis moins de 2 ans : chaque cas a ses conditions. Une vente ne dépassant pas 15 000 € est aussi exonérée ; à plusieurs, ce seuil vaut pour la part de chacun.",
    lien: { nom: 'Impôts.gouv, plus-values exonérées', url: 'https://www.impots.gouv.fr/particulier/plus-values-exonerees' },
  },
  repriseAmortissements: {
    titre: 'Amortissements repris à la revente',
    regle: "Pour un bien loué en meublé non professionnel au réel, les amortissements déduits augmentent la plus-value des ventes réalisées depuis le 15 février 2025. Certaines résidences avec services y échappent.",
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
    regle: "Le tarif est réglementé, par tranches : 3,870 % jusqu'à 6 500 €, 1,596 % jusqu'à 17 000 €, 1,064 % jusqu'à 60 000 €, puis 0,799 %. S'y ajoute un forfait de 339,58 € pour les formalités, puis la TVA de 20 %, que le notaire reverse à l'État. Ce tarif est maintenu jusqu'au 29 février 2028.",
    extrait: 'la rémunération perçue par le notaire est le montant hors taxe',
    lien: { nom: "Notaires de France, les frais d'acquisition", url: 'https://www.notaires.fr/fr/immobilier-fiscalite/financement/les-frais-dacquisition' },
  },
  debours: {
    titre: 'Formalités et débours',
    regle: "C'est une estimation : 1 200 € pour un dossier courant, formalités du notaire comprises, plus 0,10 % de contribution de sécurité immobilière. Le montant réel dépend du dossier.",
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
    regle: "Le départ, −1,2 % par an, est le recul des prix des logements anciens mesuré par l'Insee sur un an au 3e trimestre 2026, pour toute la France. La suite reste votre hypothèse : appuyez-vous sur les ventes récentes du secteur.",
    lien: { nom: 'Insee, prix des logements anciens au 3e trimestre 2026', url: 'https://www.insee.fr/fr/statistiques/9149846' },
  },
  ventesComparables: {
    titre: 'Ventes comparables',
    regle: "Les prix réellement signés chez le notaire sont publics. Relevez trois ventes récentes, proches et de surface voisine. Les ventes affichées au départ sont des exemples.",
    lien: { nom: 'Demandes de valeurs foncières, données officielles', url: 'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/' },
  },
  ventesSecteur: {
    titre: 'Ventes autour du bien',
    regle: "Prix de vente publiés par les Finances publiques, sans les frais de notaire ni les honoraires d'agence payés par l'acquéreur. Le fichier paraît en avril et en octobre : les ventes des derniers mois manquent. Sont écartées les ventes de plusieurs logements, avec un commerce, sur plan ou aux enchères, et celles dont le prix au m² s'éloigne de plus de 2,5 fois la médiane. La surface est celle déclarée aux impôts, qui peut différer de la loi Carrez.",
    lien: { nom: 'Demandes de valeurs foncières géolocalisées', url: 'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/' },
  },
  dpeAdresse: {
    titre: 'DPE à cette adresse',
    regle: "Diagnostics déposés à l'Ademe depuis juillet 2021, encore valables et non remplacés. L'étage et la porte sont ceux saisis par le diagnostiqueur. Les DPE plus anciens ne sont plus valables.",
    lien: { nom: 'Ademe, DPE des logements existants', url: 'https://data.ademe.fr/datasets/dpe03existant' },
  },
  risquesAdresse: {
    titre: 'Risques du secteur',
    regle: "Risques naturels et technologiques recensés par l'État. Ce résumé ne remplace pas l'état des risques, que le vendeur doit remettre à l'acquéreur dès la première visite.",
    lien: { nom: 'Géorisques', url: 'https://www.georisques.gouv.fr/' },
  },
  delaiVente: {
    titre: 'Délai de vente et négociation',
    regle: "Au 3e trimestre 2026, le réseau Laforêt mesure en moyenne 101 jours pour vendre et 4,8 % de négociation : 84 jours et 3,2 % à Paris, 99 jours et 4,6 % en Île-de-France, 101 jours et 5,1 % en régions. Ce sont les ventes d'un seul réseau : celles du secteur priment.",
    extrait: "Le délai de vente moyen s'établit à 101 jours",
    lien: { nom: 'Laforêt, tendances du 3e trimestre 2026', url: 'https://www.laforet.com/espace-presse/marche/immobilier-ancien-tendances-3eme-trimestre-2026' },
  },
  decoteDelai: {
    titre: 'Effet du temps sur la négociation',
    regle: "Une agence Orpi donne ces fourchettes : 1 à 3 % de négociation pour une vente en moins de 30 jours, 3 à 5 % de 30 à 90 jours, 5 à 8 % au-delà. Le départ prend 2 % pour le prix attractif et 6,5 % pour le prix haut. Les 220 jours du prix haut sont une hypothèse : quatre mois sans offre, puis le délai moyen de 101 jours.",
    lien: { nom: 'Orpi Le Cap Immobilier, le coût d’un bien surestimé', url: 'https://www.orpi.com/capsud/actualites/bien-surestime-a-montpellier-ouest-le-vrai-cout-en-2026' },
  },
  conditionPret: {
    titre: 'Condition de prêt',
    regle: "Quand l'acheteur emprunte, la promesse de vente prévoit qu'elle s'annule sans pénalité si la banque refuse. Il a au moins un mois pour obtenir son prêt, en général 45 à 60 jours. Les 5 mois perdus en cas d'échec sont une hypothèse : ces deux mois, puis un délai de vente moyen.",
    lien: { nom: 'Service-Public, fiche F188', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F188' },
  },
  apportUsuel: {
    titre: 'Apport attendu par les banques',
    regle: "Aucune loi n'impose d'apport. Les banques demandent en général 10 % au moins, soit à peu près les frais de notaire et de garantie. L'application juge l'apport solide à partir de 10 % du budget total de l'acheteur, et fragile s'il ne couvre pas les frais de notaire.",
    extrait: 'les banques exigent un apport minimum de 10 % pour un prêt immobilier',
    lien: { nom: "Empruntis, l'apport personnel minimum", url: 'https://www.empruntis.com/financement/conditions-pret-immobilier/emprunter-sans-apport/minimum-apport-personnel/' },
  },
  ajustements: {
    titre: "Ajustements d'estimation",
    regle: "Il n'existe pas de barème officiel. Les valeurs proposées sont le milieu des fourchettes d'une agence : +5 à +15 % pour un bien refait, +3 à +10 % en étage élevé avec ascenseur, −10 à −20 % sans ascenseur, −10 à −15 % en rez-de-chaussée sur cour, +5 à +10 % avec un extérieur, +3 à +8 % avec un stationnement. Les décotes pour travaux, −7 et −15 %, sont des hypothèses.",
    lien: { nom: 'Pulp Immobilier, méthode d’estimation', url: 'https://www.pulp-immobilier.fr/actualites-immobilieres/estimer-son-bien-immobilier-soi-meme-la-methode-fiable-chiffres-a-lappui' },
  },
  valeurVerte: {
    titre: 'Effet du DPE sur le prix',
    regle: "Écarts moyens avec un logement classé D, à caractéristiques égales, sur les ventes de 2024. Maison : A +17 %, B +13 %, C +7 %, E −9 %, F −18 %, G −25 %. Appartement : A +16 %, B +12 %, C +6 %, E −4 %, F −8 %, G −12 %.",
    lien: { nom: 'AidesDPE, d’après les Notaires de France', url: 'https://www.aidesdpe.com/etudes/valeur-verte' },
  },
  revenusMenages: {
    titre: 'Revenus des ménages',
    regle: "Répartition par décile du revenu disponible en 2023, en France métropolitaine. Le revenu médian est de 23 450 € par an pour une personne seule, 44 820 € pour un couple sans enfant et 58 670 € pour un couple avec enfants.",
    lien: { nom: 'Insee, enquête Revenus fiscaux et sociaux 2023', url: 'https://www.insee.fr/fr/statistiques/8731688?sommaire=8731855' },
  },
  indemnite: {
    titre: 'Indemnité de remboursement anticipé',
    regle: "La banque peut demander au maximum six mois d'intérêts sur le capital remboursé, sans dépasser 3 % du capital restant dû. Rien n'est dû si la vente suit une mutation professionnelle, une perte d'emploi subie ou un décès.",
    lien: { nom: 'Service-Public, fiche F1669', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1669' },
  },
  evolutionLongue: {
    titre: 'Évolution future des prix',
    regle: "C'est votre hypothèse : le calcul part de prix stables. L'Insee mesure un recul de 1,2 % sur un an au 3e trimestre 2026, repris dans le coût de l'attente, mais une seule année ne se prolonge pas sur trente ans. Essayez aussi une baisse et une hausse.",
    lien: { nom: 'Insee, prix des logements anciens au 3e trimestre 2026', url: 'https://www.insee.fr/fr/statistiques/9149846' },
  },
  irl: {
    titre: 'Évolution des loyers',
    regle: "L'indice de référence des loyers a augmenté de 1,57 % sur un an au 3e trimestre 2026. Il limite la révision annuelle des loyers. La valeur de départ, 1,5 %, s'en approche.",
    lien: { nom: 'Insee, indice au 3e trimestre 2026', url: 'https://www.insee.fr/fr/statistiques/9081853' },
  },
  placement: {
    titre: "Rendement de l'épargne",
    regle: "C'est votre hypothèse : 2,5 % net par an sert d'exemple. Utilisez le rendement réel de vos placements, une fois l'impôt payé.",
  },
  ptzMontant: {
    titre: 'Montant du prêt à taux zéro',
    regle: "Il finance 50, 40, 40 ou 20 % du coût selon la tranche de revenus, ou 30, 20, 20 et 10 % pour une maison neuve. Le coût retenu est plafonné selon la zone et le foyer. Le prêt ne dépasse pas le total des autres prêts, ou 125 % de ce total pour la première tranche.",
    lien: { nom: 'Service-Public, fiche F10871', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10871' },
  },
  ptzRevenus: {
    titre: 'Plafonds de revenus du PTZ',
    regle: "Pour une personne seule : 49 000 € en zone A, 34 500 € en B1, 31 500 € en B2 et 28 500 € en C. Le plafond augmente avec le foyer : 1,5 fois pour deux personnes, 1,8 pour trois, 2,1 pour quatre.",
    lien: { nom: 'Anil, le prêt à taux zéro', url: 'https://www.anil.org/votre-besoin/acheter/financement/prets-reglementes/ptz/' },
  },
  ptzZone: {
    titre: 'Zone du logement',
    regle: "Chaque commune est classée selon la tension de son marché : A bis et A pour les plus tendues, puis B1, B2 et C. Le simulateur de Service-Public donne la zone d'une commune.",
    lien: { nom: 'Service-Public, zone A, B ou C', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/R46110' },
  },
  ptzAncien: {
    titre: 'Prêt à taux zéro dans l’ancien',
    regle: "Le logement doit se trouver en zone B2 ou C, et les travaux représenter au moins 25 % du coût total. Après travaux, le logement doit en général atteindre la classe D du DPE.",
    lien: { nom: 'Service-Public, fiche F34966', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F34966/1' },
  },
  relais: {
    titre: 'Montant du prêt relais',
    regle: "La banque avance une partie de la valeur du bien à vendre, moins le crédit en cours, sur un à deux ans. En franchise partielle, vous payez les intérêts chaque mois. En franchise totale, vous les payez à la vente et ne réglez que l'assurance.",
    extrait: 'entre 60 et 70 %, et au plus 80 % de la valeur du bien actuel à vendre',
    lien: { nom: 'La finance pour tous, le prêt relais', url: 'https://www.lafinancepourtous.com/pratique/immobilier/credit-immobilier/le-pret-relais/' },
  },
  tauxRelais: {
    titre: 'Taux du prêt relais',
    regle: "4,60 % sert d'exemple, proche des 4,61 % qu'Empruntis attribue à la Banque de France pour 2026. La même page cite aussi des offres autour de 3,40 % : utilisez le taux de la banque.",
    lien: { nom: 'Empruntis, taux moyen du prêt relais', url: 'https://www.empruntis.com/financement/prets-bancaires/pret-relais/pret-relais-taux-moyen/' },
  },
  coutRenovation: {
    titre: 'Coût des travaux',
    regle: "45 000 € sert d'exemple. Une rénovation globale aidée par MaPrimeRénov' coûtait en moyenne 47 100 € en 2023. Seul un devis donne le montant réel.",
    lien: { nom: "Selectra, d'après l'Observatoire national de la rénovation énergétique", url: 'https://selectra.info/energie/renovation-energetique/marche' },
  },
  maPrimeRenov: {
    titre: "MaPrimeRénov', rénovation d'ampleur",
    regle: "L'aide couvre 80, 60, 45 ou 10 % des travaux hors taxes selon les revenus, dans la limite de 30 000 € de travaux pour deux classes gagnées et de 40 000 € pour trois ou plus. Le logement doit être classé E, F ou G.",
    lien: { nom: "Anah, mode d'emploi de MaPrimeRénov' (PDF)", url: 'https://www.anah.gouv.fr/document/maprimerenov-mode-emploi' },
  },
  ecoPtz: {
    titre: 'Éco-prêt à taux zéro',
    regle: "Il prête jusqu'à 50 000 € sans intérêts, sur 20 ans au maximum, pour une rénovation globale. Pour des travaux ponctuels, le plafond va de 7 000 à 30 000 €.",
    lien: { nom: 'Service-Public, fiche F19905', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F19905' },
  },
  locationDpe: {
    titre: 'DPE et droit de louer',
    regle: "En métropole, un logement classé G n'est plus décent depuis le 1er janvier 2025. La limite passe à F en 2028, puis à E en 2034. Un projet de loi en discussion au Parlement pourrait assouplir ces règles : vérifiez avant de conclure.",
    lien: { nom: 'Pierre fiscale, décence et DPE', url: 'https://www.pierrefiscale.fr/dispositifs/decence-et-dpe/' },
  },
  locationNue: {
    titre: 'Impôt sur la location nue',
    regle: "En micro-foncier, jusqu'à 15 000 € de loyers par an, 30 % sont déduits d'office. Au réel, on déduit les charges, les travaux et les intérêts. Un déficit hors intérêts réduit le revenu global jusqu'à 10 700 € par an ; le reste se reporte 10 ans.",
    lien: { nom: 'Service-Public, fiche F1991', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1991' },
  },
  locationMeublee: {
    titre: 'Impôt sur la location meublée',
    regle: "En micro-BIC, jusqu'à 83 600 € de recettes en 2026, 50 % sont déduits d'office. Au réel, on déduit les charges, les intérêts et l'amortissement.",
    lien: { nom: 'Service-Public, fiche F32744', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F32744' },
  },
  prelevementsSociaux: {
    titre: 'Prélèvements sociaux',
    regle: "Pour les revenus de 2026, le taux est de 17,2 % sur les loyers d'une location nue, et de 18,6 % sur ceux d'un meublé non professionnel et sur les dividendes. La part de CSG déductible n'est pas comptée.",
    lien: { nom: 'Impôts.gouv, prélèvements sociaux des loyers', url: 'https://www.impots.gouv.fr/particulier/questions/je-donne-un-bien-en-location-dois-je-payer-des-prelevements-sociaux' },
  },
  societe: {
    titre: 'Impôt sur les sociétés',
    regle: "Le bénéfice est taxé à 15 % jusqu'à 42 500 €, puis à 25 %. Le taux réduit demande un capital entièrement versé et détenu à 75 % au moins par des particuliers. Le bénéfice versé aux associés supporte ensuite 31,4 %.",
    extrait: "Un taux réduit fixé à 15 % peut s'appliquer pour la part des bénéfices allant jusqu'à 42 500 €.",
    lien: { nom: 'Service-Public Entreprendre, fiche F23575', url: 'https://www.service-public.gouv.fr/entreprendre/vosdroits/F23575' },
  },
  amortissement: {
    titre: "Amortissement de l'immeuble",
    regle: "Les durées sont des hypothèses, dans les usages courants : 30 à 50 ans pour un immeuble, 10 à 12 ans pour les aménagements, 5 à 10 ans pour les meubles. Le terrain ne s'amortit pas. En meublé, l'amortissement ne peut pas créer de déficit.",
    lien: { nom: "PAP, l'amortissement en LMNP", url: 'https://www.pap.fr/bailleur/impots-taxes/comment-fonctionne-lamortissement-en-lmnp/a24586' },
  },
  nuitsMax: {
    titre: 'Limite de nuits par an',
    regle: "Louer sa résidence principale en meublé de tourisme est limité à 120 jours par an, ou moins si la commune en décide, avec un minimum de 90 jours. Dépasser cette limite expose à une amende.",
    lien: { nom: 'Service-Public, fiche F33175', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33175' },
  },
  tourismeFiscal: {
    titre: 'Impôt sur la courte durée',
    regle: "Un meublé de tourisme non classé a droit à 30 % d'abattement, jusqu'à 15 000 € de recettes par an. Classé, il a droit à 50 %, jusqu'à 83 600 € en 2026. Cet impôt n'est pas déduit ici.",
    lien: { nom: 'Service-Public, fiche F32744', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F32744' },
  },
  commissionPlateforme: {
    titre: 'Commission de la plateforme',
    regle: "Depuis le 13 octobre 2026, Airbnb prélève en général 15,5 % hors taxes à l'hôte, soit 18,6 % avec la TVA. D'autres plateformes ont leurs propres tarifs.",
    lien: { nom: 'Location Direct, commissions 2026', url: 'https://location-direct.fr/location-vacances-en-direct/commission-airbnb-booking-abritel' },
  },
  marchand: {
    titre: 'Marchand de biens',
    regle: "En s'engageant à revendre sous cinq ans, un professionnel paie 0,715 % de droits au lieu d'environ 6 %. Si le bien n'est pas revendu à temps, les droits ordinaires sont réclamés, avec des intérêts de retard.",
    lien: { nom: 'Hayot Expertise, fiscalité du marchand de biens', url: 'https://hayot-expertise.fr/blog/tva-immobiliere-marchand-de-biens-2026' },
  },
  tvaMarge: {
    titre: 'TVA à la revente',
    regle: "La revente d'un immeuble achevé depuis plus de cinq ans est exonérée de TVA, sauf si le vendeur choisit de la payer : elle porte alors sur la marge si l'achat n'a pas ouvert droit à déduction. Des travaux lourds qui rendent le bien neuf imposent la TVA sur le prix. Quand la TVA s'applique, celle des travaux est récupérée.",
    lien: { nom: 'Bulletin officiel des finances publiques', url: 'https://bofip.impots.gouv.fr/bofip/2482-PGP.html' },
  },
  tvaTravaux: {
    titre: 'TVA sur les travaux',
    regle: "Dans un logement achevé depuis plus de deux ans, le taux est de 10 % pour les travaux d'amélioration et d'entretien, et de 5,5 % pour la rénovation énergétique. Il est de 20 % pour les gros travaux et les autres cas.",
    lien: { nom: 'Service-Public Entreprendre, fiche F23568', url: 'https://entreprendre.service-public.gouv.fr/vosdroits/F23568' },
  },
  esperanceVie: {
    titre: 'Espérance de vie',
    regle: "Nombre d'années restant à vivre en moyenne, d'après les tables 2020-2024. À 75 ans : 14,8 ans pour une femme et 12,1 ans pour un homme. Pour un couple, le calcul va jusqu'au second décès.",
    lien: { nom: 'Insee, tables de mortalité 2020-2024', url: 'https://www.insee.fr/fr/statistiques/8670202?sommaire=8670204' },
  },
  viagerOccupe: {
    titre: 'Bouquet et viager occupé',
    regle: "Quand le vendeur reste chez lui, on retire de la valeur du bien les loyers que l'acheteur ne percevra pas pendant l'espérance de vie. Le bouquet représente souvent 20 à 30 % de cette valeur occupée, et le reste devient la rente.",
    lien: { nom: 'Guide du viager, le calcul', url: 'https://guide-du-viager.fr/calcul-viager/' },
  },
  tauxTechnique: {
    titre: 'Taux technique',
    regle: "Il traduit le fait qu'un euro versé plus tard vaut moins qu'un euro d'aujourd'hui. 2 % est une hypothèse : pour une femme de 75 ans et un loyer annuel de 4 % de la valeur, la décote obtenue reste proche des 49,3 % du barème Daubry 2023. À 0 %, la rente est une simple division.",
    lien: { nom: 'Rochat Viagers, extrait du barème Daubry', url: 'https://rochat-viagers.fr/blog/simulateur-calcul-viager-2026-gratuit.html' },
  },
  renteImposable: {
    titre: 'Impôt sur la rente',
    regle: "Seule une partie de la rente est imposable, selon l'âge au premier versement : 40 % de 60 à 69 ans, 30 % à partir de 70 ans. Pour un couple marié, on retient l'âge du plus âgé.",
    lien: { nom: 'Service-Public, fiche F3173', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F3173' },
  },
  droitPartage: {
    titre: 'Droit de partage',
    regle: "Il se calcule sur la valeur nette partagée, pas sur la soulte : 1,10 % après un divorce, une séparation de corps ou une rupture de Pacs, et 2,50 % dans les autres cas, comme une succession.",
    lien: { nom: 'Bulletin officiel des finances publiques', url: 'https://bofip.impots.gouv.fr/bofip/3258-PGP.html' },
  },
  emolumentsPartage: {
    titre: 'Rémunération du notaire pour un partage',
    regle: "Le tarif porte sur la valeur du bien avant déduction du crédit : 4,837 % jusqu'à 6 500 €, 1,995 % jusqu'à 17 000 €, 1,330 % jusqu'à 60 000 €, puis 0,998 %. La TVA de 20 % s'ajoute.",
    lien: { nom: 'Article A. 444-121 du code de commerce, copie', url: 'https://lawplayer.com/fr/article/LEGITEXT000005634379/LEGIARTI000041684463' },
  },
  ratios: {
    titre: 'Vos ratios commerciaux',
    regle: "Les valeurs de départ sont des exemples, pas des statistiques de la profession : une vente pour deux mandats, 40 mandats pour 100 estimations et 12 visites par vente. Remplacez-les par vos chiffres des douze derniers mois.",
  },
} satisfies Record<string, Source>

export type CleSource = keyof typeof SOURCES
