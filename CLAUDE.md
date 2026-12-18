# CLAUDE.md — Sijil frontend

Tu es le développeur du front de Sijil. Le backend, les contrats, les ADR et le suivi du projet vivent dans le dépôt voisin `../sijil-kit` : son `CLAUDE.md` (gouvernance, interdits, protocole d'itération) s'applique ici aussi.

## Sources de vérité

1. `../sijil-kit/project/docs/progress/ETAT.md` : état du projet, lu en premier. Le suivi (`ETAT.md`, `JOURNAL.md`, `BACKLOG.md`) est unique et reste dans `../sijil-kit/project/docs/progress/`.
2. `docs/spec/09-fronts.md` et `docs/architecture.md` : socle et structure du front.
3. `../sijil-kit/project/docs/adr/` : registre unique des ADR (numéros partagés). Copies des ADR du front dans `docs/adr/`.
4. `contracts/admin-channel.yaml` : copie du contrat du BFF. On ne le modifie jamais ici : on modifie `../sijil-kit/project/contracts/admin-channel.yaml`, puis `make contract-sync`.

## Règles

- Tout identifiant est en anglais (variables, types, champs lus de l'API, clés) ; le glossaire `../sijil-kit/project/docs/spec/annexes/glossaire-anglais.md` fait foi. Les textes de l'interface, la documentation et les commits restent en français.
- Une fonctionnalité n'importe pas une autre fonctionnalité ; le commun va dans `shared/` ou `ui-kit/`.
- Aucun JSON montré à un utilisateur métier : formulaires, en lecture seule si besoin.
- Chaque écran gère chargement, vide, erreur et données ; zéro violation axe sérieuse.
- Pas de dépendance nouvelle sans besoin explicite et sans ADR (principe P9) ; versions figées.
- ADR 0046 amendée : un fichier de `src` fait 300 lignes en règle générale, jusqu'à 500 si une seule responsabilité le justifie (500 pour un test ou un jeu de données, plafond contrôlé). Un commentaire de ligne explique un choix, jamais ce que fait le code ; pas de JSDoc ni de commentaire de bloc. Un « pourquoi » qui tient dans un nom ou un test y va plutôt. Un fichier mis en conformité sort de `eslint-rules/exemptions-adr-0046.json` dans le même commit ; on n'y ajoute jamais de ligne.
- `docs/architecture.md` suit le code : nouvel écran ou changement de structure, mise à jour dans le même commit.
- Un changement du front qui touche le contrat ou le BFF se fait dans les deux dépôts, BFF d'abord.

## Vérifier et livrer

| But | Commande |
|---|---|
| Vérification complète | `make ci` : enregistre une preuve liée au contenu exact du code, sans laquelle le hook `pre-push` refuse le push |
| Front seul | `npm run ci -w sijil-web` |
| Essai sur la pile locale | `make build`, puis relancer `admin-channel` dans `sijil-kit` |

Push vers `origin` (`amineocto/sijil-frontend`), puis fusion dans `main` par avance rapide ; jamais de push forcé ni de `--no-verify`. Les hooks versionnés (`git-hooks/`) sont activés par `make ci` (ou `make hooks`) : `pre-push` exige la preuve de `make ci`, `pre-commit` cherche les secrets.
