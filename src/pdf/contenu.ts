import { VERIFIE_LE } from '../calc/baremes'
import type { Jour } from '../calc/echeances'
import type { CleSource, Source } from '../calc/sources'
import { essentiel, repartition, type Repartition } from '../bilan'
import { nomClient, type Client, type Marche, type Profil } from '../donnees'
import type { Dossier } from '../dossier'
import { estConnu, estPrete, FAMILLE, valeurChamp, visibles } from '../fiche'
import { dateLongue, eur } from '../format'
import { attente } from '../tools/vendeur'
import { OUTILS } from '../tools'
import type { Outil } from '../tools/type'
import { sourceAffichee } from '../ui/sources'

export interface Bloc { titre: string; label: string; valeur: string; phrase: string; faits: { nom: string; valeur: string }[]; note: string }
export interface Contenu {
  titre: string
  pour: string
  mot: string
  vedette: { titre: string; valeur: string; suite: string } | null
  repartition: Repartition | null
  blocs: Bloc[]
  indique: { nom: string; valeur: string; hypothese: boolean }[]
  regles: { titre: string; regle: string; source: string }[]
  mention: string
  signature: string
  /** Agence titulaire de la carte professionnelle. */
  agence: string
}

export const nomSigne = (p: Profil) => (p.nom && p.ei ? `${p.nom} EI` : p.nom)

export const TITRES = { vendre: 'Votre projet de vente', acheter: "Votre projet d'achat", investir: 'Votre investissement' }

/** Les infobulles parlent au mandataire ; le PDF, à son client. */
const POUR_LE_CLIENT: Partial<Record<CleSource, string>> = {
  evolution: "L'évolution des prix est une hypothèse. Le point de départ, −1,2 % par an, vient de l'Insee pour toute la France. Les ventes récentes du secteur permettent de l'ajuster.",
}

/** La calculette dont le résultat ouvre déjà le document : elle n'est pas répétée plus bas. */
const VEDETTES = { vendre: ['solde-vente', 'net-vendeur'], acheter: ['capacite-emprunt', 'budget-total'], investir: ['rentabilite'] }

export const outilsPrets = (client: Client, d: Dossier, saisi: Partial<Dossier>): Outil[] =>
  OUTILS.filter((o) => o.categorie === FAMILLE[client.projet] && estPrete(o, d, saisi))

/** Choix proposé au départ : l'essentiel, et de quoi décider. */
export const CHOIX_DEPART = new Set(['solde-vente', 'cout-attente', 'capacite-emprunt', 'budget-total', 'rentabilite'])

export function contenuPdf({ client, d, saisi, choix, sources, mot, profil, marche, jour }: {
  client: Client; d: Dossier; saisi: Partial<Dossier>; choix: Set<string>; sources: boolean; mot: string; profil: Profil; marche: Marche; jour: Jour
}): Contenu {
  const { projet } = client
  const retenus = outilsPrets(client, d, saisi).filter((o) => choix.has(o.id))
  const ouvre = VEDETTES[projet].find((id) => outilsPrets(client, d, saisi).some((o) => o.id === id))
  const avecVedette = ouvre !== undefined && retenus.some((o) => o.id === ouvre)
  // La répartition vient du solde, du budget ou de la rentabilité : elle suit leur sélection.
  const pile = { vendre: 'solde-vente', acheter: 'budget-total', investir: 'rentabilite' }[projet]

  const cles = new Set(retenus.flatMap((o) => o.sources))
  return {
    titre: TITRES[projet],
    pour: `Pour ${nomClient(client)}`,
    mot: mot.trim(),
    vedette: avecVedette ? essentiel(projet, d, saisi) : null,
    repartition: choix.has(pile) ? repartition(projet, d, saisi) : null,
    blocs: retenus.filter((o) => !(avecVedette && o.id === ouvre)).map((o) => {
      const r = o.resultat(d)
      return {
        titre: o.titre, label: r.label, valeur: r.format(r.valeur), phrase: r.phrase, note: o.note,
        faits: o.id === 'cout-attente'
          ? [3, 6, 9, 12].map((m) => ({ nom: `${m} mois`, valeur: eur(attente(d, m).total) }))
          : r.faits,
      }
    }),
    indique: sources
      ? visibles(projet, d).flatMap((s) => s.champs).filter((c) => estConnu(c, saisi))
        .map((c) => ({ nom: c.label, valeur: valeurChamp(c, d), hypothese: !!c.hypothese && !(c.cle in saisi) }))
      : [],
    regles: sources
      ? [...cles].map((c: CleSource) => {
        const s: Source = sourceAffichee(c, marche)
        return { titre: s.titre, regle: POUR_LE_CLIENT[c] ?? s.regle, source: s.lien?.nom ?? 'Hypothèse à ajuster ensemble' }
      })
      : [],
    mention: `Estimation non contractuelle, établie le ${dateLongue(jour)}. Barèmes vérifiés le ${VERIFIE_LE}.`,
    signature: [nomSigne(profil), 'Agent commercial', profil.reseau, profil.rsac && ['RSAC', profil.rsacLieu, profil.rsac].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
    agence: [profil.agence, profil.garant && `Garantie financière : ${profil.garant}`].filter(Boolean).join(' · '),
  }
}

/** Nom de fichier sans accent ni signe, accepté partout. */
export const nomFichier = (client: Client) =>
  `${TITRES[client.projet]} ${client.nom}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.pdf'
