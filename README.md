# Calculette Immo

La boîte à outils chiffrée du mandataire immobilier : vingt-six calculettes, pensées pour le mobile et utilisables sur ordinateur.

## Travailler sur le projet

```sh
npm install
npm run dev          # application en local
npm test             # tests des calculs et des calculettes, avec couverture
npm run build        # types et version de production
npm run test:ecran   # parcours dans un navigateur, après un build
```

## Où se trouve quoi

- `src/calc/baremes.ts` : tous les taux et barèmes, avec leur date. C'est là qu'une règle se modifie.
- `src/calc/echeances.ts` : les règles montrées dans « Taux et barèmes », leur période et le jour où les revoir. À mettre à jour avec les barèmes. Une règle est signalée dès son échéance, les taux du crédit après 45 jours, le reste un an après `VERIFIE_JOUR`. L'avertissement s'affiche à l'accueil, dans les calculettes qui citent la source concernée et avant l'envoi du PDF.
- `src/calc/moteurs.ts` et `src/calc/projets.ts` : les calculs, sans interface.
- `src/calc/vente.ts` : la stratégie de prix, la solidité des offres et les chiffres des objections.
- `src/calc/sources.ts` : la règle et le lien affichés dans chaque infobulle.
- `src/calc/secteur.ts` : les ventes réelles autour d'une adresse, reconstituées à partir du fichier public.
- `src/services.ts` : les services publics interrogés pour « Préparer un rendez-vous » (IGN, data.gouv.fr, Ademe, Géorisques).
- `src/incertitudes.ts` : les points que l'application ne peut pas trancher, et qui peut les confirmer. Ils s'affichent dans une pastille « À confirmer par… ». À retirer une fois confirmés.
- `src/cession.ts` : ce que le dossier dit de la plus-value, commun à Plus-value et Solde après vente.
- `src/tools/` : les vingt-six calculettes, par famille.
- `src/offres.ts` : les offres reçues, lues dans le dossier et comparées.
- `src/objections.ts` : les objections du vendeur et leurs réponses chiffrées.
- `src/donnees.ts` et `src/etat.ts` : clients, profil et taux relevés, et leur enregistrement sur l'appareil.
- `src/sauvegarde.ts` : le fichier de sauvegarde protégé par mot de passe et la réunion des fiches de deux appareils. Une nouvelle donnée gardée sur l'appareil s'ajoute aussi à `Contenu`, sinon elle n'est pas transférée. Un fichier déjà créé doit toujours pouvoir s'ouvrir.
- `src/fiche.ts` : les champs de la fiche client et ce dont chaque calculette a besoin.
- `src/bilan.ts` : le contenu de la présentation.
- `src/pdf/` : le contenu et la mise en page du PDF.
- `src/pages/` : les écrans autour des calculettes (clients, fiche, présentation, PDF, profil, sauvegarde, barèmes).
- `src/Reglages.tsx` et `src/affichage.ts` : le choix des calculettes affichées, gardé sur l'appareil.
- `src/ui/` : curseurs, graphiques et animations.

## Règles

Chaque évolution passe par une pull request vers `main`. La vérification « Vérifications » contrôle les types, les calculs (100 % des lignes de calcul et de sauvegarde testées), la construction et les parcours sur mobile et ordinateur. Une fois la pull request fusionnée, le site est publié sur GitHub Pages.

Les fiches client, le nom, le logo et le numéro RSAC restent sur l'appareil. Ils n'en sortent que dans un PDF ou un fichier de sauvegarde chiffré, créés par le mandataire. Seule l'adresse d'un bien, quand on la cherche, part vers les services publics de `src/services.ts`. Aucune donnée réelle ne doit entrer dans ce dépôt, qui est public : les tests utilisent des noms inventés.

Un chiffre que le client n'a pas donné n'est jamais remplacé en silence par une valeur d'exemple.

Les résultats sont des estimations non contractuelles.
