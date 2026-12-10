# 0058 — Validation des formulaires par `shared/validation`, sans Zod

Statut : acceptée (décision du développeur)
Date : 2026-12-10
Constat d'origine : AUD-20261128-F40 (deux voies de validation)

## Décision

- Toute règle de saisie du front est une fonction de `shared/validation` (ou un module voisin de l'écran qui l'emploie) qui rend un message en français ou `undefined`. Les écrans gardent leur saisie dans `useState`.
- Zod et `@hookform/resolvers` sont retirés. Les schémas Zod de l'éditeur de type, de la création d'un type et de la revue sont remplacés par `editorProblems`, `newTypeProblems` et `reviewProblems`.
- `react-hook-form` reste seulement dans l'éditeur de type, comme conteneur des champs simples (libellés, famille, niveau, sensibilité) ; son résolveur appelle `editorProblems`. Les rubriques structurées sont des objets tenus hors du formulaire (`usePartsStore`), parce que la comparaison profonde de React Hook Form ignore l'ordre des clés et perdait le réordonnancement des métadonnées.

## Pourquoi

Deux voies (Zod d'un côté, `shared/validation` de l'autre) donnaient trois formulations de la même règle de code et des messages différents d'un écran à l'autre. Une seule voie, des fonctions simples, testées une fois. Le paquet du front perd Zod.
