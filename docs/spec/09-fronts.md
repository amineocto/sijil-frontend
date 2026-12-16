# 09 — Socle commun des fronts

Un seul front, **sijil-web**, servi par le BFF unique `admin-channel` (ADR 0032) : documents (lot 4 et suivants) et catalogue des types sous `/catalogue` (lot 3).

## Principes

- Le front ne parle qu'au BFF `admin-channel`, sur la même origine (fichiers statiques servis par le BFF, API sous `/api`).
- Aucun jeton dans le navigateur ; l'authentification passe par la session du BFF (voir `../sijil-kit/project/docs/spec/05-securite.md`).
- Le front n'est pas une barrière de sécurité : il masque ce que l'utilisateur ne peut pas faire, et le BFF refuse.
- Français par défaut, textes externalisés (i18n prêt pour l'arabe : direction RTL prise en compte dans le thème) [P].

## Stack

| Besoin | Choix |
|---|---|
| Build | Vite, TypeScript `strict`, chemins absolus `@/` |
| Données serveur | TanStack Query (cache, invalidation, états de chargement) |
| Routage | React Router (routes déclaratives, chargement paresseux par page) |
| Formulaires | `useState` et règles de `shared/validation` (ADR 0058) ; React Hook Form garde seulement les champs simples de l'éditeur de type |
| Client HTTP | Généré depuis l'OpenAPI du BFF (`openapi-typescript` + `openapi-fetch`) ; jeton CSRF ajouté automatiquement |
| Composants | **`@awb/ui`**, charte et composants de la banque, avec Tailwind 4 (ADR 0037 ; remplace Mantine, DEC-18) |
| Tests | Vitest + Testing Library (composants), MSW (bouchons réseau), Playwright (bout en bout sur les bouchons MSW dans `make ci` ; `e2e-stack` contre le BFF et la pile locale, hors CI), axe (accessibilité) |
| Qualité | ESLint (règles react-hooks et jsx-a11y), Prettier, `tsc --noEmit` en CI |

## Structure du front

```text
sijil-web/
  src/
    app/          routage, layout, fournisseurs (QueryClient, thème, i18n)
    features/     un dossier par fonctionnalité : pages, composants, hooks, règles de saisie
    shared/       composants et hooks transverses du front
    api/          client généré, ne jamais éditer à la main
  e2e/            scénarios Playwright
```

Règle : une fonctionnalité n'importe pas une autre fonctionnalité. Ce qui est commun remonte dans `shared/`.

## Exigences UX communes

- Chaque écran gère quatre états : chargement, vide, erreur (message lisible et `correlationId` affiché) et données.
- Les listes sont paginées par curseur (« Charger plus » ou défilement), avec filtres reflétés dans l'URL, sauf le texte libre d'une recherche, qui passe par l'état de navigation et n'apparaît jamais dans l'adresse.
- Les actions destructives demandent une confirmation, et la suppression logique peut être annulée.
- Les formulaires valident en ligne et affichent les erreurs du serveur champ par champ (Problem Details `errors[]`).
- Accessibilité WCAG 2.1 AA : navigation clavier complète, focus visible, libellés, contrastes. Zéro violation axe sérieuse en CI.
- Performance : bundle initial inférieur à 250 Ko gzip, pages chargées à la demande.

## BFF (Spring Boot)

Le BFF est `admin-channel`, dans le dépôt **sijil-kit** (voir `../sijil-kit/channel/admin-channel/README.md`).

- Client OIDC confidentiel avec PKCE, session côté serveur dans Redis (ADR 0062), CSRF, en-têtes de sécurité.
- Un endpoint par besoin d'écran, pas de proxy générique. Le BFF relaie les records des SDK de `sijil-api` et `sijil-catalogue` (ADR 0057).
- Il appelle les API avec un jeton échangé pour l'utilisateur connecté (RFC 8693), d'audience propre à chaque API.
- Son contrat OpenAPI, source du client TypeScript, est `../sijil-kit/project/contracts/admin-channel.yaml`. Ce dépôt en garde une copie contrôlée, `contracts/admin-channel.yaml` (`npm run contract:check`).
