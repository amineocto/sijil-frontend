# 0046 — Fichiers de 300 lignes au plus et code sans commentaire

Statut : acceptée
Date : 2026-11-28
Décisions liées : principe P9 (simplicité), spec 08 (axe « clean code »), ADR 0026 (structure par couche), ADR 0037 (socle du front), revue du 2026-11-28 (constats AUD-20261128-J10, J13, F34, F38)
Responsable de validation : responsable du projet
Validée par : responsable du projet, 2026-11-28 (« Accept as proposed ») : les quatre choix proposés sont retenus

## Contexte

Le responsable du projet a posé trois règles d'écriture le 2026-11-28 :

1. une classe ne dépasse pas 300 lignes ;
2. le code ne porte pas de commentaire : il s'explique par ses noms ;
3. le code se lit comme une spécification.

Aucune n'est écrite dans une décision ni vérifiée par la CI. Aujourd'hui :

- Checkstyle limite un fichier Java à 500 lignes et une méthode à 60 lignes ;
- ESLint ne limite pas la longueur d'un fichier du front ;
- `CLAUDE.md` demande seulement « pas de commentaire qui répète le code ».

## Mesures du 2026-11-28

### Longueur des fichiers

| Périmètre | Fichiers | Au-delà de 300 lignes |
|---|---|---|
| Backend, code de production (Java) | 573 | 7 |
| Backend, tests (Java) | 275 | 14 |
| Front, `sijil-web` et `ui-kit` (TypeScript, hors fichier généré) | 140 | 11, dont 3 jeux de données de test |

Fichiers de production au-delà de 300 lignes :

| Backend | Lignes | Front | Lignes |
|---|---|---|---|
| `CreditDocumentSource` | 441 | `rubrics/editors.tsx` | 499 |
| `JdbcTypeRepository` | 416 | `TermDrawer.tsx` | 495 |
| `JdbcDocumentRepository` | 409 | `RequirementSetForm.tsx` | 489 |
| `S3ContentStore` | 407 | `DossierPage.tsx` | 486 |
| `KafkaOutboxRelay` | 391 | `DocumentActions.tsx` | 400 |
| `WorkerConfiguration` | 373 | `EditorPage.tsx` | 367 |
| `FileNetDocumentSource` | 316 | `Layout.tsx` | 338 |
| | | `DepositPage.tsx` | 326 |

### Commentaires

| Périmètre | Fichiers avec commentaire | Lignes de commentaire | Part des lignes |
|---|---|---|---|
| Backend, code de production | 562 sur 573 | 4 439 | 11,5 % |
| Backend, tests | 193 sur 275 | 637 | 2,3 % |
| Front, code de production | 87 sur 98 | 494 | 4,3 % |
| Front, tests et jeux de données | 19 sur 42 | 70 | 1,4 % |

Dans le code de production du backend :

- presque tout est de la Javadoc (4 262 lignes, 1 431 blocs) ; 177 lignes sont des commentaires de ligne ;
- 616 lignes citent un constat d'audit, une ADR ou un élément de lot : elles servent de traçabilité ;
- répartition : `libs` 1 089 lignes, `sijil-api` 1 064, `vision360-api` 605, `sijil-catalogue` 583, `sijil-worker` 450, connecteurs 409, `admin-channel` 235.

La règle des 300 lignes est donc presque tenue : 15 fichiers de production à découper. La règle « sans commentaire » touche en revanche presque tous les fichiers.

## Décision

### 1. Longueur

- Un fichier de code de production ne dépasse pas **300 lignes**, toutes lignes comptées. Java : `src/main/java`. Front : `sijil-web/src` et `ui-kit/src`, hors tests et jeux de données.
- Les tests et les jeux de données de test gardent la limite actuelle de **500 lignes**.
- Les fichiers générés sont exclus (`sijil-web/src/api/schema.d.ts`).
- La limite d'une méthode Java reste à 60 lignes.

### 2. Commentaires

- Le code Java et TypeScript, tests compris, ne porte **aucun commentaire** : ni Javadoc, ni commentaire de ligne.
- Ce qu'un commentaire disait va ailleurs :

| Le commentaire disait | Où cela va |
|---|---|
| Ce que fait le code | Dans le nom de la classe, de la méthode ou de la variable ; sinon dans une méthode extraite et nommée |
| Pourquoi ce choix | Dans un test nommé d'après la règle, ou dans une ADR (`CLAUDE.md` le demande déjà) |
| D'où vient la règle (constat, ADR, lot) | Dans le message du commit et dans le backlog |

- Exceptions :
  - les directives d'outil (`eslint-disable` avec son motif, `@ts-expect-error`) ;
  - la Javadoc des contrats publiés à d'autres équipes : `../sijil-kit/commons/source-spi` aujourd'hui, le SDK de l'API demain.
- Hors périmètre : les fichiers de configuration (YAML, XML, SQL, Makefile).

### 3. Code écrit comme une spécification

Convention, sans outil : un nom de méthode énonce la règle (`canEndItsRetention`), un nom de test est une phrase. Elle se vérifie en revue et à l'audit (spec 08, axe « clean code »).

### 4. Mise en conformité de l'existant : liste de dérogations qui ne peut que diminuer

- Les deux règles sont vérifiées par la CI depuis l'acceptation.
- Les fichiers qui ne les respectent pas aujourd'hui sont inscrits, un par un, dans une liste de dérogations versionnée.
- Un fichier nouveau n'est pas sur la liste : il respecte les règles dès sa création.
- On ne peut que retirer des fichiers de la liste. Un fichier nettoyé en sort dans le même commit.
- Le nettoyage se fait module par module, dans des commits séparés : `libs`, puis `sijil-api`, `sijil-catalogue`, `vision360-api`, connecteurs, `sijil-worker`, `admin-channel`, puis le front.
- Les 15 fichiers de plus de 300 lignes sont découpés en premier.

## Options écartées

| Option | Pourquoi écartée |
|---|---|
| Tout nettoyer en un commit | Environ 860 fichiers modifiés d'un coup, dont 650 de production : revue impossible, et risque de perdre le « pourquoi » porté par certains commentaires |
| Règle sans outil, appliquée au fil de l'eau | Rien n'empêche la dérive ; la revue du 2026-11-28 a montré que le code écrit le jour même portait encore des commentaires |
| Garder les commentaires qui expliquent un « pourquoi » | Aucun outil ne distingue un « pourquoi » d'une paraphrase : la règle redevient une affaire d'appréciation |

## Outillage

| Règle | Backend (`sijil-kit`) | Front (`sijil-frontend`) |
|---|---|---|
| 300 lignes | Checkstyle `FileLength` : 300 sur le code de production, 500 sur les tests | ESLint `max-lines` : 300, et 500 sur les tests et jeux de données |
| Aucun commentaire | Checkstyle `IllegalToken` sur les jetons de commentaire | Règle locale `eslint-rules/no-comments.mjs` |
| Exception permanente | `../sijil-kit/project/build/checkstyle/suppressions.xml` : Javadoc de `../sijil-kit/commons/source-spi` | Directives d'outil, reconnues par la règle |
| Dérogations provisoires | `../sijil-kit/project/build/checkstyle/exemptions-adr-0046.xml` | `eslint-rules/exemptions-adr-0046.json` |
| Liste tenue à jour | `../sijil-kit/project/scripts/code-rule-exemptions.py`, lancé par `make java-ci` de `sijil-kit` | `scripts/check-code-rule-exemptions.mjs` du dépôt `sijil-frontend`, lancé par `make ci` |

Aucune dépendance nouvelle. Le script de chaque dépôt fait échouer la CI si un fichier de la liste respecte déjà la règle ou n'existe plus : la liste ne garde que des fichiers encore à traiter.

Dérogations au 2026-11-28, relevées par les outils eux-mêmes :

| Dépôt | Fichiers de plus de 300 lignes | Fichiers avec commentaire |
|---|---|---|
| `sijil-kit` | 7 | 737 |
| `sijil-frontend` | 8 | 106 |

## Conséquences

- `CLAUDE.md` des deux dépôts et la grille de la spec 08 reprennent les deux règles.
- La Javadoc disparaît du code de production. Les interfaces internes (`ContentStore`, `TypeRepository`) se documentent par leurs noms et par leurs tests.
- Les identifiants de constat (`AUD-…`) quittent le code : l'historique Git et le backlog les gardent.
- Charge : le découpage des 15 fichiers et le nettoyage d'environ 860 fichiers (650 de production, 210 de test) représentent de l'ordre de 10 à 15 jours-personne. L'estimation sera affinée après le premier module (`libs`).
- Risque : supprimer un commentaire sans reporter son « pourquoi ». Parade : un commit par module, relu, et un test ou une ADR pour chaque choix non évident.

## Points décidés le 2026-11-28

1. **Tests** : limite à 500 lignes ; 300 pour le code de production.
2. **Javadoc des contrats publiés** (`../sijil-kit/commons/source-spi`, futur SDK) : seule exception admise.
3. **Comptage** : toutes les lignes du fichier.
4. **Mise en conformité** : liste de dérogations qui ne peut que diminuer.

## Reste à faire

- Découper les 15 fichiers de production de plus de 300 lignes.
- Retirer les commentaires module par module, en reportant chaque « pourquoi » dans un nom, un test ou une ADR.
- Rien n'empêche encore d'ajouter une ligne à la liste de dérogations : cela se voit à la revue du commit.
