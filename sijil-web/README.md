# sijil-web

Sijil web : le front unique de Sijil. Recherche globale, dossiers et leur complétude, fiche document et ses actions, dépôt, et catalogue des types (types, exigences, dictionnaire, revues, partage 360). Socle : `docs/spec/09-fronts.md` ; composants et charte **`@awb/ui`** de la banque, mise en page Tailwind, coquille du poste CRC (ADR 0037). `@awb/ui` est construit en local tant que le Nexus interne est injoignable : `make awb-ui AWB_UI_SRC=<dépôt awb-ui>` avant `npm ci`.

## BFF et session

- Le front parle à `admin-channel` (contrat `contracts/admin-channel.yaml` (copie du dépôt sijil-kit)) sur la même origine : connexion OIDC par le BFF, un 401 relance la connexion, « Se déconnecter » close la session du BFF puis celle de l'IdP. Aucun jeton dans le navigateur.
- L'aperçu est lu par le BFF (jamais d'URL présignée de lecture côté navigateur) puis affiché depuis la mémoire du navigateur. Seul l'envoi d'un fichier va directement vers la quarantaine, par l'URL présignée de la session (un objet, 5 minutes).
- La finalité (document d'un autre parcours) et le motif de bris de glace (document restreint) sont saisis par l'utilisateur et relayés en en-têtes, jamais dans l'adresse.
- **Données de démonstration** : en développement et dans les tests, le BFF est remplacé par des bouchons MSW (`src/mocks`), sans aucune donnée réelle ; `?demo=lecteur` change d'utilisateur. Le service worker de MSW (`public/`) n'est jamais livré dans le build de production.

## Commandes

| But                                                                                           | Commande                   |
| --------------------------------------------------------------------------------------------- | -------------------------- |
| Lancer en développement (bouchons MSW)                                                        | `npm run dev -w sijil-web` |
| Régénérer le client depuis le contrat                                                         | `npm run api -w sijil-web` |
| Vérification complète (contrat, lint, format, types, tests et axe, build, budget, Playwright) | `npm run ci -w sijil-web`  |

Avec le BFF réel : `VITE_MOCKS=false npm run dev -w sijil-web` (proxy vers `SIJIL_BFF_URL`, par défaut `http://localhost:8082`, lancé par `make run-admin-channel`).

## Écrans

Le détail de chaque écran est dans `docs/architecture.md` (section « Écrans ») ; les routes sont dans `src/app/routes.tsx`.

| Écran                             | Route                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Accueil                           | `/`                                                                                                    |
| Recherche globale                 | `/recherche` (et `/recherche/plein-texte`)                                                             |
| Complétude d'un dossier           | `/recherche/completude`, `/dossiers/:partyType/:partyId/completude`                                    |
| Dossier d'une partie              | `/dossiers/:partyType/:partyId`                                                                        |
| Documents supprimés d'un dossier  | `/dossiers/:partyType/:partyId/supprimes` (contributeur)                                               |
| Dépôt                             | `/depot`                                                                                               |
| Fiche document et actions         | `/documents/:id`                                                                                       |
| Types de document                 | `/catalogue`, `/catalogue/types/nouveau`, `/catalogue/types/:code`                                     |
| Brouillon et soumission d'un type | `/catalogue/types/:code/brouillon`, `/catalogue/types/:code/soumission`                                |
| Revues                            | `/catalogue/revues`, `/catalogue/types/:code/versions/:version/revue`                                  |
| Jeux d'exigences                  | `/catalogue/exigences`, `/catalogue/exigences/nouveau`, `/catalogue/exigences/:code/versions/:version` |
| Dictionnaire de métadonnées       | `/catalogue/dictionnaire`                                                                              |
| Partage 360                       | `/catalogue/partage`                                                                                   |

## Scénarios de bout en bout

`npm run e2e -w sijil-web` (inclus dans `npm run ci`) : Playwright sur le serveur de développement et les bouchons MSW, axe sur chaque écran, contraste compris.

| Fichier                            | Ce qu'il vérifie                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/depot.e2e.ts`                 | Un contributeur dépose une carte d'identité, le document passe la quarantaine, s'ouvre et se retrouve dans le dossier du client |
| `e2e/catalogue-publication.e2e.ts` | Un contributeur rédige et soumet une version de type, un réviseur l'approuve et la publie                                       |
| `e2e/petit-ecran.e2e.ts`           | À 375 px, la recherche, le dossier et sa complétude tiennent dans la largeur                                                    |
| `e2e/supprimes.e2e.ts`             | Un contributeur supprime un document, le retrouve dans l'onglet « Supprimés » du dossier et le restaure au clavier              |

## Essais sur la pile réelle

`make e2e-stack` (ou `npm run e2e:stack -w sijil-web`) : Playwright contre Sijil web servi par `admin-channel` (http://localhost:8082, ou `SIJIL_WEB_URL`), sans bouchon. Il faut la pile locale lancée depuis `sijil-kit` (`make up`, les cinq applications, la façade avec `VISION360_SIJIL_ENABLED=true make run-vision360-api` pour la recherche plein texte) et un `admin-channel` qui embarque le build courant (`make build` ici, puis relancer `admin-channel`). Hors de `make ci`, qui n'a pas de pile.

| Fichier              | Ce qu'il vérifie                                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `connexion.setup.ts` | Connexion des sept comptes de test par la page de Keycloak ; sessions gardées hors du dépôt, dans le dossier temporaire du système                                                                                                         |
| `screens.stack.ts`   | Pour chaque profil : le menu attendu ; chaque écran sans erreur affichée, sans erreur JavaScript ni réponse 5xx, sans débordement, sans violation axe sérieuse ; refus clair du dossier pour un profil qui ne lit pas les documents        |
| `document.stack.ts`  | Dépôt d'une carte d'identité générée (PDF dont le texte porte le numéro déclaré), quarantaine réelle (ClamAV, format, contenu), fiche et aperçu, volet du dossier, recherche plein texte, finalité demandée au lecteur d'un autre parcours |
| `catalogue.stack.ts` | Quatre yeux : le contributeur soumet une nouvelle version d'un type, le réviseur l'approuve et la publie ; déconnexion qui close aussi la session Keycloak                                                                                 |

Chaque passage laisse des traces sur la pile locale : une carte d'identité de plus dans le dossier du client 15243 et une version de plus du type `TRADE_REGISTER_EXTRACT` (seule sa description change).
