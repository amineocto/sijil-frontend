# Décisions du front

Le registre des ADR de Sijil est unique et reste dans le dépôt backend : `sijil-kit/project/docs/adr/`. Les numéros sont partagés entre les deux dépôts. Une nouvelle ADR du front prend le numéro suivant de ce registre et y est référencée.

Ce dossier garde une copie des ADR propres au front :

| ADR | Titre | Statut |
|---|---|---|
| [0037](0037-charte-awb-ui.md) | Front : charte et composants AWB (`@awb/ui`) à la place de Mantine | acceptée |
| [0040](0040-icones-lucide-react.md) | Icônes de l'interface avec `lucide-react`, version figée | acceptée |
| [0046](0046-fichiers-de-300-lignes-et-code-sans-commentaire.md) | Fichiers de 300 lignes au plus et code sans commentaire (les deux dépôts) | acceptée |
| [0058](0058-validation-des-formulaires-par-shared-validation.md) | Validation des formulaires par `shared/validation`, sans Zod (inscrite au registre unique) | acceptée (décision du développeur) |

ADR du backend qui concernent le front, à lire dans `sijil-kit/project/docs/adr/` :

| ADR | Sujet |
|---|---|
| 0032 | BFF unique `admin-channel` et front unique `sijil-web` |
| 0038 | Dictionnaire de métadonnées tenu par le Data Office |
| 0039 | Politique de rétention et base légale facultatives |
| 0041 | Administration des parcours (proposée) |
| 0042 | Séparation du front dans le dépôt `sijil-frontend` |
| 0043 | Familles `omnichannel` et `channel` ; le BFF s'appelle `admin-channel` (son client Keycloak reste `sijil-bff`) |
| 0057 | Architecture cible : le BFF relaie les records des SDK de `sijil-api` et `sijil-catalogue` |
| 0059 | Décisions du 2026-12-11 (dont la restauration des documents supprimés) |
| 0060 | Documents VIP |
| 0062 | Sessions du BFF dans Redis |
| 0064 | Antivirus et OCR réglables par type, lecture avant dépôt, écran de dépôt en lot à trois colonnes |
