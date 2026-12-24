/**
 * Tous les taux et barèmes de l'application, vérifiés le 24 décembre 2026.
 * C'est le seul fichier à modifier quand une règle change.
 */
export const VERIFIE_LE = '24 décembre 2026'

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
/** Estimation des formalités et débours (cadastre, état hypothécaire, urbanisme). */
export const DEBOURS = 1_200

/** Plus-value des particuliers : règles 2026, maintenues par le budget 2027. */
export const PLUS_VALUE = {
  impot: 19,
  prelevementsSociaux: 17.2,
  forfaitAcquisition: 7.5,
  forfaitTravaux: 15,
  anneesForfaitTravaux: 5,
  prixExonere: 15_000,
}

/** Règles du Haut Conseil de stabilité financière : assurance comprise. */
export const HCSF = { effortMax: 35, dureeMax: 25 }

/** Taux moyens relevés par Meilleurtaux en décembre 2026, hors assurance. */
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
