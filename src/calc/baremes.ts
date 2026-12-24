/**
 * Tous les taux et barèmes de l'application, vérifiés le 24 décembre 2026.
 * C'est le seul fichier à modifier quand une règle change.
 */
export const VERIFIE_LE = '24 décembre 2026'
/** Le même jour, pour savoir si la vérification date trop. */
export const VERIFIE_JOUR = '2026-12-24'

/** Droits de mutation, barème DGFiP du 1er juin 2026. Tous les autres départements sont à 5 %. */
export const DMTO = {
  tauxCourant: 5,
  exceptions: {
    '05': 4.5, '06': 4.5, '07': 4.5, '16': 4.5, '26': 4.5, '36': 3.8, '48': 4.5,
    '60': 4.5, '65': 4.5, '71': 4.5, '971': 4.5, '976': 4.5,
  } as Record<string, number>,
  /** Un primo-accédant n'est pas concerné par la hausse au-delà de 4,5 %. */
  plafondPrimo: 4.5,
  /** Taux votés pour une première propriété (art. 1594 F septies du CGI). */
  premierePropriete: { '73': 4 } as Record<string, number>,
  taxeCommunale: 1.2,
  /** Prélèvement de l'État, en % de la part départementale. */
  fraisAssiette: 2.37,
  /** Logement neuf : taxe de publicité foncière, sur le prix hors taxes. */
  neuf: 0.715,
}

/** Émoluments du notaire (art. A. 444-91 du code de commerce), hors taxes, en vigueur jusqu'au 29 février 2028. */
export const EMOLUMENTS = [
  { jusqua: 6_500, taux: 3.87 },
  { jusqua: 17_000, taux: 1.596 },
  { jusqua: 60_000, taux: 1.064 },
  { jusqua: Infinity, taux: 0.799 },
]
export const TVA = 20
/** Contribution de sécurité immobilière. */
export const CSI = { taux: 0.1, minimum: 15 }
/** Estimation des formalités, TVA comprise, et des débours (cadastre, état hypothécaire, urbanisme). */
export const DEBOURS = 1_200
/** Forfait du notaire pour les formalités d'une vente, hors taxes. Il fait partie des 1 200 € ci-dessus. */
export const FORMALITES_HT = 339.58

/** Plus-value des particuliers : règles 2026, maintenues par le budget 2027. */
export const PLUS_VALUE = {
  impot: 19,
  prelevementsSociaux: 17.2,
  forfaitAcquisition: 7.5,
  forfaitTravaux: 15,
  anneesForfaitTravaux: 5,
  /** Pour la part de chaque vendeur. */
  prixExonere: 15_000,
}

/**
 * Évolution annuelle des prix proposée au départ dans le coût de l'attente. Sur trente ans, Acheter ou louer part de prix stables.
 * Logements anciens, sur un an, au 3e trimestre 2026 (Insee).
 */
export const EVOLUTION_PRIX = -1.2

/** Règles du Haut Conseil de stabilité financière : assurance comprise. */
export const HCSF = { effortMax: 35, dureeMax: 25 }

/** Taux moyens relevés par Meilleurtaux, hors assurance, et jour du relevé. Chacun peut les actualiser dans l'application. */
export const TAUX_RELEVES_LE = '2026-12-24'
export const TAUX_MOYENS: Record<number, number> = { 15: 3.55, 20: 3.8, 25: 3.9 }

/** Agent commercial en micro-entreprise (BNC, régime général), taux 2026. */
export const MICRO = {
  cotisations: 25.6,
  formation: 0.2,
  versementLiberatoire: 2.2,
  abattement: 34,
  plafondCA: 83_600,
  seuilTVA: 37_500,
}

export const DEPARTEMENTS: [string, string][] = [
  ['01', 'Ain'], ['02', 'Aisne'], ['03', 'Allier'], ['04', 'Alpes-de-Haute-Provence'], ['05', 'Hautes-Alpes'],
  ['06', 'Alpes-Maritimes'], ['07', 'Ardèche'], ['08', 'Ardennes'], ['09', 'Ariège'], ['10', 'Aube'], ['11', 'Aude'],
  ['12', 'Aveyron'], ['13', 'Bouches-du-Rhône'], ['14', 'Calvados'], ['15', 'Cantal'], ['16', 'Charente'],
  ['17', 'Charente-Maritime'], ['18', 'Cher'], ['19', 'Corrèze'], ['2A', 'Corse-du-Sud'], ['2B', 'Haute-Corse'],
  ['21', "Côte-d'Or"], ['22', "Côtes-d'Armor"], ['23', 'Creuse'], ['24', 'Dordogne'], ['25', 'Doubs'], ['26', 'Drôme'],
  ['27', 'Eure'], ['28', 'Eure-et-Loir'], ['29', 'Finistère'], ['30', 'Gard'], ['31', 'Haute-Garonne'], ['32', 'Gers'],
  ['33', 'Gironde'], ['34', 'Hérault'], ['35', 'Ille-et-Vilaine'], ['36', 'Indre'], ['37', 'Indre-et-Loire'],
  ['38', 'Isère'], ['39', 'Jura'], ['40', 'Landes'], ['41', 'Loir-et-Cher'], ['42', 'Loire'], ['43', 'Haute-Loire'],
  ['44', 'Loire-Atlantique'], ['45', 'Loiret'], ['46', 'Lot'], ['47', 'Lot-et-Garonne'], ['48', 'Lozère'],
  ['49', 'Maine-et-Loire'], ['50', 'Manche'], ['51', 'Marne'], ['52', 'Haute-Marne'], ['53', 'Mayenne'],
  ['54', 'Meurthe-et-Moselle'], ['55', 'Meuse'], ['56', 'Morbihan'], ['57', 'Moselle'], ['58', 'Nièvre'], ['59', 'Nord'],
  ['60', 'Oise'], ['61', 'Orne'], ['62', 'Pas-de-Calais'], ['63', 'Puy-de-Dôme'], ['64', 'Pyrénées-Atlantiques'],
  ['65', 'Hautes-Pyrénées'], ['66', 'Pyrénées-Orientales'], ['67', 'Bas-Rhin'], ['68', 'Haut-Rhin'], ['69', 'Rhône et Lyon'],
  ['70', 'Haute-Saône'], ['71', 'Saône-et-Loire'], ['72', 'Sarthe'], ['73', 'Savoie'], ['74', 'Haute-Savoie'],
  ['75', 'Paris'], ['76', 'Seine-Maritime'], ['77', 'Seine-et-Marne'], ['78', 'Yvelines'], ['79', 'Deux-Sèvres'],
  ['80', 'Somme'], ['81', 'Tarn'], ['82', 'Tarn-et-Garonne'], ['83', 'Var'], ['84', 'Vaucluse'], ['85', 'Vendée'],
  ['86', 'Vienne'], ['87', 'Haute-Vienne'], ['88', 'Vosges'], ['89', 'Yonne'], ['90', 'Territoire de Belfort'],
  ['91', 'Essonne'], ['92', 'Hauts-de-Seine'], ['93', 'Seine-Saint-Denis'], ['94', 'Val-de-Marne'], ['95', "Val-d'Oise"],
  ['971', 'Guadeloupe'], ['972', 'Martinique'], ['973', 'Guyane'], ['974', 'La Réunion'], ['976', 'Mayotte'],
]

/** Prêt à taux zéro, offres émises du 1er avril 2025 au 31 décembre 2027. */
export type Zone = 'A' | 'B1' | 'B2' | 'C'
export const PTZ = {
  /** Revenu maximal de chaque tranche, une fois divisé par le coefficient familial. */
  tranches: {
    A: [25_000, 31_000, 37_000, 49_000],
    B1: [21_500, 26_000, 30_000, 34_500],
    B2: [18_000, 22_500, 27_000, 31_500],
    C: [15_000, 19_500, 24_000, 28_500],
  } as Record<Zone, number[]>,
  /** Plafonds de ressources : de une à huit personnes et plus. */
  coefPlafond: [1, 1.5, 1.8, 2.1, 2.4, 2.7, 3, 3.3],
  /** Choix de la tranche et coût retenu : de une à cinq personnes et plus. */
  coefFamilial: [1, 1.5, 1.8, 2.1, 2.4],
  coutUnePersonne: { A: 150_000, B1: 135_000, B2: 110_000, C: 100_000 } as Record<Zone, number>,
  quotites: { collectif: [50, 40, 40, 20], maison: [30, 20, 20, 10], ancien: [50, 40, 40, 20] },
  /** Durée totale et différé, en années. */
  durees: [[25, 10], [20, 8], [15, 2], [10, 0]],
  travauxMin: 25,
  zonesAncien: ['B2', 'C'] as Zone[],
}

/** Indemnité de remboursement anticipé : plafonds légaux. */
export const IRA = { pctCapital: 3, moisInterets: 6 }

/** Prêt relais : part de la valeur du bien avancée par la banque. */
export const RELAIS = { quotiteMax: 80, moisMax: 24 }

/** Partage d'un bien : droit de partage, et émoluments du notaire (art. A. 444-121 du code de commerce). */
export const PARTAGE = { separation: 1.1, autre: 2.5 }
export const EMOLUMENTS_PARTAGE = [
  { jusqua: 6_500, taux: 4.837 },
  { jusqua: 17_000, taux: 1.995 },
  { jusqua: 60_000, taux: 1.33 },
  { jusqua: Infinity, taux: 0.998 },
]

/** Revenu disponible annuel des ménages par décile (Insee, enquête ERFS 2023). */
export type Menage = 'tous' | 'seul' | 'couple' | 'famille'
export const DECILES: Record<Menage, number[]> = {
  tous: [16_070, 21_410, 25_870, 30_620, 36_250, 42_690, 50_650, 60_800, 78_390],
  seul: [12_510, 15_560, 18_340, 21_000, 23_450, 25_920, 29_130, 33_520, 41_720],
  couple: [25_930, 31_660, 36_270, 40_560, 44_820, 50_040, 56_570, 64_880, 82_260],
  famille: [33_220, 41_350, 47_480, 53_150, 58_670, 64_610, 72_670, 83_960, 104_910],
}

/** Survivants à chaque âge, de 60 à 99 ans, pour 100 000 naissances (Insee, tables 2020-2024). */
export const SURVIE = {
  femme: [
    95_121, 94_725, 94_297, 93_835, 93_331, 92_789, 92_209, 91_595, 90_940, 90_235, 89_475, 88_659, 87_788, 86_859, 85_858, 84_775, 83_587, 82_281, 80_844, 79_263,
    77_514, 75_572, 73_416, 71_019, 68_358, 65_421, 62_186, 58_639, 54_776, 50_611, 46_165, 41_474, 36_608, 31_681, 26_830, 22_174, 17_836, 13_927, 10_539, 7_708,
  ],
  homme: [
    90_664, 89_912, 89_096, 88_207, 87_245, 86_212, 85_102, 83_913, 82_646, 81_311, 79_905, 78_424, 76_866, 75_231, 73_508, 71_688, 69_763, 67_718, 65_535, 63_205,
    60_725, 58_097, 55_314, 52_360, 49_215, 45_867, 42_338, 38_649, 34_830, 30_915, 26_976, 23_084, 19_327, 15_783, 12_536, 9_655, 7_195, 5_180, 3_599, 2_416,
  ],
}

/** Écart de prix selon le DPE, par rapport à un logement classé D (Notaires de France, ventes de 2024). */
export type Dpe = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
export const DPE: Dpe[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
export const VALEUR_VERTE: Record<'maison' | 'appartement', Record<Dpe, number>> = {
  maison: { A: 17, B: 13, C: 7, D: 0, E: -9, F: -18, G: -25 },
  appartement: { A: 16, B: 12, C: 6, D: 0, E: -4, F: -8, G: -12 },
}
/** Première année où un logement de cette classe ne peut plus être loué. */
export const LOCATION_INTERDITE: Partial<Record<Dpe, number>> = { G: 2025, F: 2028, E: 2034 }

/** MaPrimeRénov', rénovation d'ampleur, plafonds de ressources au 1er janvier 2026. */
export const RENOVATION = {
  taux: [80, 60, 45, 10],
  profils: ['très modestes', 'modestes', 'intermédiaires', 'supérieurs'],
  plafondDeuxClasses: 30_000,
  plafondTroisClasses: 40_000,
  classes: ['E', 'F', 'G'] as Dpe[],
  tva: 5.5,
  ecoPtz: 50_000,
  /** Par nombre de personnes, de une à cinq, puis supplément par personne. */
  plafonds: {
    idf: [
      [24_031, 35_270, 42_357, 49_455, 56_580, 7_116],
      [29_253, 42_933, 51_564, 60_208, 68_877, 8_663],
      [40_851, 60_051, 71_846, 84_562, 96_817, 12_257],
    ],
    regions: [
      [17_363, 25_393, 30_540, 35_676, 40_835, 5_151],
      [22_259, 32_553, 39_148, 45_735, 52_348, 6_598],
      [31_185, 45_842, 55_196, 64_550, 73_907, 9_357],
    ],
  },
}

/** Impôt sur les loyers, revenus 2026. */
export const LOYERS = {
  microFoncier: { plafond: 15_000, abattement: 30 },
  microBic: { plafond: 83_600, abattement: 50 },
  /** Location nue. */
  sociauxFoncier: 17.2,
  /** Location meublée non professionnelle. */
  sociauxBic: 18.6,
  deficitImputable: 10_700,
  reportAnnees: 10,
  is: { reduit: 15, seuil: 42_500, normal: 25 },
  dividendes: 31.4,
  /** Hypothèses d'amortissement : part du terrain, puis durées en années. */
  amortissement: { terrain: 15, immeuble: 40, travaux: 12, meubles: 7 },
}

/** Résidence principale louée en meublé de tourisme : nuits au maximum par an. */
export const NUITS_RESIDENCE_PRINCIPALE = 120

/** Part imposable d'une rente viagère, selon l'âge au premier versement. */
export const RENTE_IMPOSABLE: [number, number][] = [[70, 30], [60, 40]]
