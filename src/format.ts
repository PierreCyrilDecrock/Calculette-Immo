const nf = (min: number, max: number) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max })
const entier = nf(0, 0)
const deux = nf(2, 2)
const souple = nf(0, 2)

// L'espace fine insécable manque dans certaines polices : on la remplace par une insécable normale.
const espaces = (s: string) => s.replace(/\u202f/g, '\u00a0')
const sansZeroNegatif = (n: number) => (Math.abs(n) < 0.5 ? 0 : n)

export const nombre = (n: number) => espaces(souple.format(n))
export const eur = (n: number) => espaces(entier.format(sansZeroNegatif(n))) + '\u00a0€'
export const eurSigne = (n: number) => (n > 0.5 ? '+' : '') + eur(n)
export const eurCents = (n: number) => espaces(deux.format(n)) + '\u00a0€'
export const pourcent = (n: number) => espaces(deux.format(n)) + '\u00a0%'
export const eurCourt = (n: number) =>
  Math.abs(n) >= 1e6 ? nombre(Math.round(n / 1e4) / 100) + '\u00a0M€'
  : Math.abs(n) >= 1e4 ? entier.format(n / 1000) + '\u00a0k€'
  : eur(n)
export const pluriel = (n: number, mot: string) => `${nombre(n)}\u00a0${mot}${n >= 2 && !mot.endsWith('s') ? 's' : ''}`
