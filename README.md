# Sijil frontend

Front unique de **Sijil**, la plateforme documentaire d'AWB : recherche et dossiers clients, fiche document, dépôt, complétude, et catalogue des types (plan de classement, exigences, dictionnaire de métadonnées, revues, partage 360).

Le backend vit dans le dépôt voisin **[sijil-kit](https://github.com/amineocto/sijil)** : API, catalogue, worker et `admin-channel`, le BFF qui sert ce front et porte la session, gardée dans Redis (ADR 0032, ADR 0062).

```text
workspace-ged/
  sijil-kit/        backend (Java, Spring Boot), contrats OpenAPI, ADR, suivi du projet
  sijil-frontend/   ce dépôt
```

## Contenu

| Dossier | Rôle |
|---|---|
| `sijil-web/` | L'application React (Vite, TypeScript strict, TanStack Query, React Router, règles de saisie dans `shared/validation`) |
| `vendor/` | Paquet `@awb/ui` construit depuis le dépôt de la banque, **jamais versionné** (ADR 0037, B-032) |
| `contracts/admin-channel.yaml` | Copie du contrat du BFF ; la source est `sijil-kit/project/contracts/admin-channel.yaml` |
| `docs/` | Documentation du front : architecture, socle commun, ADR propres au front |

## Prérequis

| Outil | Pourquoi | Installation |
|---|---|---|
| Node.js 22 ou plus, et npm | construction, tests | selon le poste |
| Archive `@awb/ui` dans `vendor/` | charte de la banque, jamais versionnée ; sans elle `npm ci` échoue | `make awb-ui AWB_UI_SRC=<dépôt awb-ui>`, qui demande un accès au dépôt de la banque |
| gitleaks | `make ci` cherche les secrets, étape bloquante | `brew install gitleaks` |
| Trivy | `make ci` cherche les dépendances vulnérables, étape bloquante | `brew install trivy` |
| Chromium de Playwright | scénarios de bout en bout de `make ci` | `npx playwright install chromium` |

## Démarrer

```bash
make awb-ui AWB_UI_SRC=<dépôt awb-ui>   # une fois : construit vendor/awb-ui-*.tgz
make install
make dev                                # http://localhost:5174, sur les bouchons MSW (aucune donnée réelle)
```

Contre la pile locale réelle (BFF, Keycloak, API), lancée depuis `sijil-kit` (`make up`, puis les applications) :

```bash
make dev-bff
```

## Commandes

| But | Commande |
|---|---|
| Vérification complète, identique à la CI | `make ci` |
| Vérification du front seul | `npm run ci -w sijil-web` |
| Mise en forme | `npm run format -w sijil-web` |
| Contrat du BFF changé dans `sijil-kit` | `make contract-sync` (recopie puis régénère `sijil-web/src/api/schema.d.ts`) |
| Build de production | `make build` |
| Essais sur la pile locale réelle (hors CI) | `make e2e-stack` |

## Lien avec le BFF

`admin-channel` embarque le build de ce dépôt (`sijil-web/dist`) dans ses ressources statiques. Il le lit dans `../sijil-frontend/sijil-web/dist` par défaut (propriété Maven `sijil.web.dist` dans `sijil-kit/channel/admin-channel/pom.xml`). Ordre de livraison : `make build` ici, puis le build du BFF dans `sijil-kit`.

## Documentation

- [docs/architecture.md](docs/architecture.md) : structure, écrans, données, tests.
- [docs/spec/09-fronts.md](docs/spec/09-fronts.md) : socle commun et exigences UX.
- [docs/adr/](docs/adr/README.md) : décisions propres au front. Le registre complet des ADR reste dans `sijil-kit/project/docs/adr`.
- [sijil-web/README.md](sijil-web/README.md) : BFF, session, écrans documents, scénario de bout en bout.
