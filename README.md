# Calculette Immo

La boîte à outils chiffrée du mandataire immobilier : vingt-quatre calculettes, pensées pour le mobile et utilisables sur ordinateur.

## Travailler sur le projet

```sh
npm install
npm run dev          # application en local
npm test             # tests des calculs et des calculettes, avec couverture
npm run build        # types et version de production
npm run test:ecran   # parcours dans un navigateur, après un build
```

## Où se trouve quoi

- `src/calc/baremes.ts` : tous les taux et barèmes, avec leur date. C'est le seul fichier à modifier quand une règle change.
- `src/calc/moteurs.ts` et `src/calc/projets.ts` : les calculs, sans interface.
- `src/calc/sources.ts` : la règle et le lien affichés dans chaque infobulle.
- `src/tools/` : les vingt-quatre calculettes, par famille.
- `src/Reglages.tsx` et `src/affichage.ts` : le choix des calculettes affichées, gardé sur l'appareil.
- `src/ui/` : curseurs, graphiques et animations.

## Règles

Chaque évolution passe par une pull request vers `main`. La vérification « Vérifications » contrôle les types, les calculs (100 % des lignes de calcul testées), la construction et les parcours sur mobile et ordinateur. Une fois la pull request fusionnée, le site est publié sur GitHub Pages.

Les résultats sont des estimations non contractuelles.
