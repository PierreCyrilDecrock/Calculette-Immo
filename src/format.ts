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

/* ---------- Dates, au format AAAA-MM-JJ ---------- */

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const morceaux = (jour: string) => jour.split('-').map(Number)
export const moisAnnee = (jour: string) => `${MOIS[morceaux(jour)[1] - 1]} ${morceaux(jour)[0]}`
export const dateLongue = (jour: string) => `${morceaux(jour)[2] === 1 ? '1er' : morceaux(jour)[2]} ${moisAnnee(jour)}`
export function quand(jour: string, aujourdhui: string) {
  const [a, b] = [jour, aujourdhui].map((j) => Date.UTC(morceaux(j)[0], morceaux(j)[1] - 1, morceaux(j)[2]))
  const ecart = Math.round((b - a) / 86_400_000)
  return ecart === 0 ? "aujourd'hui" : ecart === 1 ? 'hier' : `le ${dateLongue(jour)}`
}
