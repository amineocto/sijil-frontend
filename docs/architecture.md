# Architecture du front

> À maintenir : tout nouvel écran, toute nouvelle fonctionnalité ou tout changement de structure met ce document à jour dans le même commit.

## Vue d'ensemble

```text
Navigateur ── même origine ──> admin-channel (sijil-kit) ──> sijil-api, sijil-catalogue, vision360-api
   │                              │
   │  fichiers statiques          └─ session OIDC (Keycloak) dans Redis, CSRF, en-têtes de sécurité
   └─ /api/* (JSON)
```

- Le front ne parle qu'à `admin-channel`, sur la même origine. Aucun jeton dans le navigateur : la session est celle du BFF, gardée dans Redis (ADR 0062) ; un 401 relance la connexion.
- Le front n'est pas une barrière de sécurité : il masque ce que l'utilisateur ne peut pas faire, le BFF refuse.
- Seul l'envoi d'un fichier va directement au stockage, par l'URL présignée d'une session de dépôt (quarantaine, 5 minutes).

## Structure

```text
sijil-web/src/
  app/          routes (routes.tsx), Layout (menu, en-tête, visite guidée), styles globaux
  api/          schema.d.ts, généré depuis contracts/admin-channel.yaml : ne jamais éditer
  features/     une fonctionnalité par dossier, qui n'importe pas une autre fonctionnalité
                (règle no-restricted-imports d'eslint.config.js ; seule exception : le volet du
                dossier montre la fiche d'un document, folder → document/DocumentPage)
  shared/       transverse : client API (http/ : ApiError, CSRF), session et profils, libellés, champs,
                types et familles (documentTypes, typeIndex), complétude (completeness/),
                ui/ (composants, états chargement, vide et erreur, icônes)
  mocks/        bouchons MSW du BFF (développement et tests)
  test/         rendu de test, serveur MSW, contrôle axe
```

## Écrans

| Route | Fonctionnalité | Contenu |
|---|---|---|
| `/` | `app/HomePage` | Accueil : actions du profil (dépôt, complétude d'un dossier, catalogue) et dossiers récemment ouverts ; mène au catalogue un profil qui ne lit pas les documents |
| `/recherche`, `/recherche/plein-texte` | `search` | Recherche globale : texte, métadonnées et identifiants de parties de tous les documents lisibles, sans choix de partie. Le champ de l'en-tête (`search/GlobalSearch`) est le seul champ de recherche : il y mène, le texte passé dans l'état de navigation, jamais dans l'adresse, et le garde affiché sur la page des résultats. Les résultats (`search/SearchResults`) donnent le total, le statut, la confidentialité et la version, et proposent d'ouvrir le dossier d'une partie dont l'identifiant est le texte cherché |
| `/recherche/completude`, `/dossiers/:type/:id/completude` | `shared/completeness` | Complétude d'un dossier face à un jeu d'exigences |
| `/dossiers/:type/:id` | `folder` | Documents d'une partie, par famille ; chaque pièce porte l'icône de son type (`TypeIcon`), sans vignette du contenu, et son numéro (`shared/reference`) ; statut et confidentialité en colonnes distinctes ; parcours par leur libellé (`shared/domains`) |
| `/dossiers/:type/:id/supprimes` | `folder/DeletedDocuments` | Onglet « Supprimés », montré au seul contributeur (`canContribute`) : documents supprimés du parcours (`GET /api/deleted-documents`), à l'état « Supprimé », chacun avec « Restaurer » ; un motif est demandé, le document quitte la liste et un message le confirme (ADR 0059, AUD-20261128-F09) |
| `/depot` | `deposit` | Dépôt en lot (`BatchDeposit`, AUD-20261214-UX1, livraison 1), un seul écran à trois colonnes, file, aperçu et formulaire (ADR 0064) : bandeau du titulaire repris du dossier (`?partyType=&partie=`, lien « Déposer pour un autre titulaire ») ou saisi une fois pour tout le lot, et parcours de l'agent ; file des pièces (glisser-déposer ou choix de plusieurs fichiers, refus d'un fichier déjà présent, états À compléter, Prête, Envoi…, Déposée, Refusée) ; aperçu local de la pièce sélectionnée (`shared/FilePreview`, adresse `blob:` libérée au départ, zoom, rotation, agrandissement fermé par Échap) ; formulaire de la pièce (type regroupé par famille avec recherche, canal s'il y en a plusieurs, métadonnées générées depuis le schéma, case « Document VIP » pour les seuls membres du parcours VIP, ADR 0060). « Déposer les N pièces prêtes » envoie chaque pièce l'une après l'autre (`useBatchDeposit`) : un échec n'arrête pas les autres ; un refus du serveur sur un champ remet la pièce « À compléter » avec l'erreur sur le champ ; un échec d'envoi est expliqué avec la référence de l'incident et « Renvoyer ce fichier » la renvoie. Une pièce déposée suit son contrôle (`Follow`). Raccourcis : Entrée, pièce suivante ; Ctrl Entrée, déposer. Quitter la page avec des pièces non déposées demande confirmation (`shared/leaveGuard`) ; aucun brouillon ne survit à un rechargement. Livraison 2 (ADR 0064) : pour un type dont l'extraction n'est pas `NONE`, le choix du type envoie le fichier et demande sa lecture (`useReading`, interrogation chaque seconde, 30 s au plus) ; les rubriques lues ne remplissent que les champs vides, surlignés « Lu automatiquement » sous le bandeau « Lu automatiquement sur le fichier : vérifiez avant de déposer » ; un résultat arrivé après un changement de type est ignoré ; un virus refuse la pièce ; le dépôt réutilise le fichier déjà envoyé. Modèle pur du lot : `batch.ts` |
| `/documents/:id` | `document` | Fiche, aperçu, versions, historique, actions ; finalité et bris de glace. Fil d'Ariane vers le dossier du titulaire, parties en liens, détails techniques repliés (`document/DocumentFacts`), suppression à l'écart des autres actions. Étiquette « VIP » sur un document VIP. Seul un membre du domaine VIP (`vipDomainMember` de la session) voit la case « Document VIP » de la révision des métadonnées et change le marqueur, avec le motif ; sur le document d'un autre parcours qu'il lit, s'il a le rôle contributeur, « Changer le marqueur VIP » (`document/VipMarkerAction.tsx`) envoie une révision qui ne porte que `vip` et le motif (`metadata` vide), seul changement que `sijil-api` y accepte. Les refus `vip-change-forbidden` et `vip-change-reason-required` sont dits en clair (ADR 0060) |
| `/catalogue` | `catalogue/types-list` | Types de document |
| `/catalogue/types/nouveau`, `/catalogue/types/:code` | `catalogue/type-sheet` | Fiche d'un type : définition en lecture, versions, différences champ par champ |
| `/catalogue/types/:code/brouillon` | `catalogue/draft-editor` | Éditeur par rubriques (formulaires, aucun JSON) ; rubrique « Traitements » : cases « Antivirus » (cochée par défaut) et « OCR », extraction, et « Pré-remplissage » rubrique par rubrique quand une extraction est choisie (`PrefillEditor`, ADR 0064) |
| `/catalogue/types/:code/soumission` | `catalogue/submission` | Contrôles et envoi en revue |
| `/catalogue/revues`, `…/versions/:v/revue` | `catalogue/review` | File et revue d'une version |
| `/catalogue/exigences…` | `catalogue/requirements` | Jeux d'exigences en formulaire |
| `/catalogue/dictionnaire` | `catalogue/dictionary` | Dictionnaire de métadonnées (Data Office ; lecture pour les autres) |
| `/catalogue/partage` | `catalogue/sharing` | Partage des types au portefeuille 360 (administration de domaine) : un interrupteur par type, filtre partagés / non partagés |

La visite guidée (`features/tour`) présente les écrans selon le profil de l'utilisateur.

Une adresse inconnue affiche « Page introuvable » dans la coquille (`app/NotFoundPage.tsx`). Un écran qui échoue au rendu ou au chargement affiche `app/RouteError.tsx`, avec « Recharger la page », à la place de l'écran par défaut du routeur.

**Dossiers récemment ouverts** (`shared/recentFolders.ts`) : gardés par utilisateur, dans le stockage de session du navigateur seulement, et effacés à la déconnexion. Ce sont des identifiants de clients : rien n'en est écrit dans le stockage durable.

**Saisie laissée à l'expiration de la session** (`shared/drafts.ts`, `shared/storedWork.ts`) : brouillons ouverts et adresse de retour sont gardés dans le stockage de session avec l'agent connecté. Au démarrage suivant, ils ne sont rendus que si `/api/session` désigne le même agent ; sinon ils sont effacés, comme à la déconnexion (AUD-20261214-F4).

**Échec d'envoi du fichier** (`shared/upload.ts`, `shared/deposit.ts`) : un refus du stockage ou une coupure lève `UploadError`, dont le message est affiché (`mutationMessage`). Après un tel échec, la session d'envoi est redemandée avec une nouvelle clé (`useUploadKeys` pour une nouvelle version, `${pièce}-session-${essai}` au dépôt en lot), car l'adresse de la précédente a pu expirer ; la clé du dépôt, elle, ne change pas (AUD-20261214-F3).

## Données

- **TanStack Query** pour tout appel au BFF. Clés de cache nommées par ressource (`queryKeys.draft(code)`, `["requirement-sets"]`…) ; une écriture invalide les clés concernées.
- **Clés de cache** : une ressource, une clé, dans `shared/queryKeys.ts` : versions du type (`/api/document-types/{code}/versions`, la fiche), réutilisations (`…/reuses`), brouillon en cours, type publié servi au dépôt (`/api/document-types/{code}`) et liste des types publiés. Une revue approuvée invalide la fiche, le type publié et les listes.
- **Types du catalogue** (contrat 3.0.0, API-08) : `shared/typeQueries.ts` réunit les lectures. Une seule liste, `GET /api/document-types` (`{items, page}`) : le catalogue et la file de revue (`status=IN_REVIEW`) la lisent page par page (« Charger plus ») ; le dépôt (`status=PUBLISHED`), l'index des libellés et le partage suivent `page.nextCursor` par pages de 100, dix pages au plus (`allTypes`). La fiche lit `/versions` (la plus récente d'abord) puis `/reuses` ; le droit de modifier (`canEdit`) se déduit de la session : rôle `catalogue-contributor` et parcours propriétaire, la règle qu'appliquait le BFF. L'éditeur et la soumission ouvrent le dernier brouillon par son numéro (`/versions/{version}`, objet plat avec `etag` et `pendingChecks`) ; sans brouillon, « Aucun brouillon en cours ». Les actions sont au pluriel : `…/versions` (nouvelle version, `Idempotency-Key`), `…/submissions`, `…/reviews`, `…/publications` des jeux d'exigences. Les listes `/api/domains`, `/api/metadata-terms` et `/api/requirement-sets` rendent `{items}`.
- **Types générés** : les formes lues et envoyées sont celles de `src/api/schema.d.ts` ; `shared/types.ts` n'en garde que des alias, plus la lecture de la définition d'un type, que le contrat laisse ouverte (`TypeDefinition`). Le générateur tourne avec `--empty-objects-unknown` : un objet libre du contrat (`metadata`) devient `Record<string, unknown>` et non un objet vide.
- **Client** : `openapi-fetch` typé par `src/api/schema.d.ts`. `call()` (`shared/api.ts`) transforme une réponse en échec en `ApiError` (statut, message, `correlationId`, erreurs par champ).
- **États** : `QueryState` rend chargement, erreur (avec référence) et, sur demande, un affichage dédié au 404.
- **Vocabulaire commun** (contrat 4.0.0) : documents de `sijil-api` et de la recherche plein texte se lisent pareil, `documentType {code, label}`, `lifecycleStatus`, `validityStatus` et `Party.kind`/`Party.id` ; un dépôt envoie ses parties avec `kind`, une demande de complétude avec `kind` et `id`. Les anciens champs (`documentTypeRef`, `documentType` chaîne, `status`, `Party.type`, `SearchDocument.type`, `CompletenessParty.externalId`) ne sont plus au contrat. Aucune opération dépréciée du contrat n'est appelée ni simulée : suppression par `POST /api/documents/{id}/deletions`, modification des métadonnées par `POST /api/documents/{id}/metadata-revisions`, chacune avec `If-Match` et une `Idempotency-Key` gardée tant que la demande ne change pas (`shared/idempotency.ts`). `app/deprecatedOperations.test.ts` lit les opérations marquées `deprecated` dans le contrat et échoue si le code en appelle une ; depuis 3.0.0, `PATCH` et `DELETE /api/documents/{id}` ne sont plus au contrat.
- **Aperçu et fichiers piégés** (SEC-FICHIERS, côté front) : le contenu relayé par le BFF n'est affiché dans la page que s'il est reconnu à ses premiers octets (`document/previewContent.ts` : `%PDF-`, PNG, JPEG), et le `Blob` est alors retypé d'après ces octets, quel que soit l'en-tête reçu ; tout autre contenu, y compris un « PDF » qui n'en est pas un, n'est proposé qu'en téléchargement (`application/octet-stream`). Le cadre du PDF n'a pas d'attribut `sandbox` : Chromium refuse d'ouvrir son lecteur PDF dans un cadre isolé, quelle que soit la valeur (`""`, `allow-same-origin`, `allow-scripts`, même les deux) comme avec l'attribut `csp`, essais faits sur Chromium 2026-12 ; le lecteur PDF de Chromium tourne dans sa propre origine (`chrome-extension://`) et le cadre ne reçoit jamais de HTML. `e2e/apercu.e2e.ts` (Chromium complet) vérifie que l'aperçu s'ouvre dans ce lecteur et échoue si un `sandbox` est ajouté. Restent côté serveur : inspection du contenu actif des PDF, aperçu en images.
- **Concurrence** : écritures avec `If-Match`, toujours l'`ETag` rendu par le serveur, jamais fabriqué à partir d'une révision ; un 412 est expliqué à l'utilisateur. Une restauration (`shared/restoration.tsx`, depuis la fiche juste après la suppression comme depuis l'onglet « Supprimés ») lit d'abord la fiche du document supprimé (`GET /api/deleted-documents/{id}`) et reprend son `ETag`.
- **Formulaires** : tout ce que le navigateur peut contrôler l'est **avant l'envoi**, avec les règles du serveur : contrats du BFF et de `sijil-api`, schéma de métadonnées du type, schéma de définition d'un type (`draft-editor/definitionChecks.ts`). Rien n'est envoyé, aucun fichier compris, tant qu'un champ est signalé. Les contrôles communs sont dans `shared/validation.ts`. Pas de Zod (ADR 0058). L'éditeur de type tient chaque rubrique structurée en objet (`rubrics/parts.tsx`), demande confirmation avant de quitter un brouillon modifié, ouvre la rubrique de la première erreur et, après un 412, reprend la dernière version en gardant la saisie. Les formulaires désactivent la validation native du navigateur (`noValidate`) pour afficher leurs propres messages en français.
- **Formulaire refusé** : `shared/refusedSubmit.tsx` annonce le nombre de champs à corriger (`role="alert"`), en liste les messages quand le formulaire les fournit (jeu d'exigences), et place le focus sur le premier champ en erreur. Tous les formulaires l'emploient ; un bouton d'envoi n'est jamais grisé sans dire pourquoi.
- **Ce qui reste avant la soumission d'un type** : le BFF joint à chaque lecture et enregistrement du brouillon les contrôles de soumission du catalogue (`EditableTypeVersion.pendingChecks`). `features/catalogue/shared/pendingChecks.tsx` les nomme en français (champ, puis motif) et les range par rubrique, le préfixe `definition/` des erreurs du catalogue compris (`definitionPointer`). L'éditeur marque les onglets concernés (description accessible de l'onglet), ouvre l'onglet d'un clic et ne propose « Soumettre » qu'une fois rien ne manque ; la page de soumission montre la même liste avec un lien `brouillon?rubrique=<id>`. Un champ à puces ajoute aussi ce qui est tapé quand on le quitte.
- **Dates** : affichées et saisies en jj/mm/aaaa (`shared/dates.ts`, `DateField` de `shared/ui`), quelle que soit la langue du navigateur ; la valeur envoyée reste AAAA-MM-JJ. Le champ natif `type="date"` n'est plus employé : il suivait la langue du navigateur (« mm/dd/yyyy »).
- **Listes du catalogue** : triées par libellé, ce qui s'affiche ; le lien porte le libellé, le code est en gris dessous. Les filtres s'appliquent pendant la saisie (liste des types : après 300 ms, dès deux caractères). Le dictionnaire montre un exemple tiré du motif (`patternExample`) au lieu de l'expression régulière.
- **Choix mémorisés** : le dernier jeu d'exigences choisi pour la complétude est gardé dans le navigateur (`sijil.completeness.requirementSet`) ; à défaut, le premier jeu publié par libellé. Le dossier s'évalue dès l'ouverture de l'onglet « Complétude ».
- **Actions irréversibles** : retirer un terme, publier un jeu d'exigences et publier une version de type passent par `ConfirmDialog` (`shared/ui`), qui dit la conséquence. Une publication est impossible tant que le formulaire a des modifications non enregistrées, et la revue ne présélectionne aucune décision.
- **Dossier volumineux** : la première page du dossier s'affiche aussitôt, les suivantes (dix pages au plus) se lisent en arrière-plan (`folder/folderDocuments.ts`) ; tant que tout n'est pas lu, ou si le dossier dépasse ce qui est affiché, l'onglet dit « au moins N », et un avertissement le dit au-delà de la dixième page.
- **Refus du serveur** : il reste juge. Ses erreurs (`errors[].field`, pointeur JSON, par exemple `metadata/numero`) sont rattachées au champ, et leurs codes traduits en phrases (`serverProblems`).
- **Aperçu** : un PDF ou une image s'affiche dès l'ouverture d'un document. Un autre format attend un clic, car il se télécharge.

## Interface

- Composants et charte **`@awb/ui`** (ADR 0037), Tailwind 4.
- Icônes **`lucide-react`** (ADR 0040) ; les correspondances entre un code métier et son icône sont dans `shared/ui/icons.tsx`. Un type de document a son icône (`TYPE_ICONS`), à défaut celle de sa famille.
- Session : si `/api/session` échoue, la coquille affiche l'erreur (référence, « Réessayer ») au lieu de l'écran ; aucun refus de droits n'est montré sans profil lu. Avant de renvoyer à la connexion sur un 401, `shared/drafts` sauve en `sessionStorage` la saisie des formulaires longs ouverts (brouillon de type ; le dépôt en lot, qui tient des fichiers, n'en garde pas), rendue au retour.
- Chaque écran (`Page`) nomme l'onglet du navigateur (« <titre> — Sijil ») et, à chaque changement d'écran, porte le focus sur son titre. Le menu marque l'entrée dont l'adresse est le plus long préfixe de l'adresse courante (un dossier ou une fiche relève de l'accueil, une fiche de type du catalogue). La fiche d'un type ramène au catalogue, le dépôt ouvert depuis un dossier ramène à ce dossier.
- Menu, recherche de l'en-tête et visite guidée suivent les droits du profil (`shared/session`). « Accueil » et la recherche globale de l'en-tête ne sont montrés qu'à un profil qui lit les documents (`canReadDocuments` : `sijil-reader`, `sijil-contributor`, `sijil-admin`, la règle `@DocumentReaders` du BFF) ; réviseur, admin de parcours et Data Office n'y trouvaient que des refus (décision du responsable, E2E-PILE-Q1).
- La page défile dans la fenêtre ; le menu latéral et l'en-tête restent collés (`sticky`). Aucune zone de défilement interne : un écran en lecture seule n'a parfois rien de focalisable, et une zone qui défile sans élément focalisable ne se parcourt pas au clavier (axe `scrollable-region-focusable`, trouvé par `e2e-stack`).
- La charte s'écrit une fois, dans `shared/ui` : `FOCUS_RING` (anneau orange-700), `IconButton`, `Panel` (cadre de carte), `CheckboxField` (seule case à cocher, aussi dans `CheckboxGroup`), `PeriodField`, `ChipsField`. `charter.test.ts` refuse ces motifs écrits ailleurs et vérifie que la bordure d'un champ (gray-500) atteint 3:1 sur blanc.
- Défauts de contraste d'`@awb/ui` contournés dans `shared/ui` : boutons, onglet actif, étiquette à contour (`Tag variant="outline"`, orange-700 au lieu d'orange-600, 3,96:1), texte du bouton secondaire foncé au survol et à l'appui (orange-700 sur orange-200 : 4,28:1, trouvé par axe en pleine transition).
- Tableaux : une liste d'enregistrements qui peut s'allonger (recherche, dossier, catalogue, file de revue, complétude) s'écrit avec `DataTable`, qui la montre en fiches sous 768 px (`mobile`). `Table` reste pour un petit tableau de référence dans une fiche (métadonnées, versions, champs modifiés, historique), de quatre colonnes au plus, qui défile seul en largeur. `e2e/petit-ecran.e2e.ts` vérifie à 375 px que la recherche, le dossier et la complétude tiennent dans la largeur.
- Petit écran (UX-P3) : sous 640 px, les filtres d'une liste tiennent à deux par ligne sous la recherche (dossier, catalogue), et une rangée de boutons (`BUTTON_ROW`, aussi dans `FormButtons`) devient une colonne de boutons de même largeur. La recherche de l'en-tête n'a qu'un anneau, celui de l'élément atteint : le cadre quand le champ a le focus (`SEARCH_FIELD_FOCUS`), le bouton seul quand il l'a. Le motif d'accès dit ce qu'il exige : la finalité seule (obligatoire) pour un profil sans bris de glace ; sinon au moins l'un des deux, chacun disant quand il est exigé. `e2e/ergonomie.e2e.ts` mesure ces règles dans Chromium.
- Lecture seule : les mêmes formulaires que l'édition, dans un `fieldset` désactivé. Les contrôles d'édition y sont masqués (`in-[fieldset:disabled]:hidden`) ; les onglets restent hors du `fieldset`.

## Tests

| Niveau | Outil | Où |
|---|---|---|
| Composants et écrans | Vitest, Testing Library, MSW | `*.test.ts(x)` à côté du code ; couverture des branches ≥ 80 % |
| Accessibilité | axe | dans les tests d'écran (`seriousViolations`) et en Playwright |
| Bout en bout | Playwright sur le serveur de développement et MSW | `sijil-web/e2e` |
| Intégration sur la pile réelle | Playwright contre `admin-channel` (BFF, Keycloak, Redis, API, Oracle, MinIO, Kafka, ClamAV, Elasticsearch) | `sijil-web/e2e-stack`, `make e2e-stack` ; hors de `make ci` |
| Budget | `sijil-web/scripts/check-bundle-size.mjs` | bundle initial < 250 Ko gzip |
| Règles d'écriture (ADR 0046) | ESLint : `max-lines` et la règle locale `eslint-rules/no-comments.mjs` | 300 lignes par fichier de `src` (500 pour un test), aucun commentaire ; dérogations provisoires dans `eslint-rules/exemptions-adr-0046.json`, tenues à jour par `scripts/check-code-rule-exemptions.mjs` |

L'essai contre le BFF réel et Keycloak est la suite `e2e-stack` : elle demande la pile locale lancée et ne tourne donc pas dans `make ci`. Ses fichiers de session et ses traces, qui contiennent de vrais jetons de la pile locale, sont écrits dans le dossier temporaire du système (`sijil-e2e-stack`), jamais dans le dépôt.
