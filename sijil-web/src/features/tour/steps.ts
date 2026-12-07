import {
  canAdministerSharing,
  canBreakGlass,
  canReadDocuments,
  canContribute,
  canContributeToCatalogue,
  canGovernDictionary,
  canReview,
  canSeeCatalogue,
  type Session,
} from "@/shared/session";

/** Étape de la visite : l'élément montré (attribut `data-tour`), un titre et une explication. */
export interface TourStep {
  target: string;
  title: string;
  body: string;
  /** Bulle au centre de l'écran (accueil) plutôt qu'à côté de l'élément. */
  centered?: boolean;
  /** Bulle sous l'élément (en-tête) plutôt qu'à sa droite (menu latéral). */
  below?: boolean;
}

/** Sélecteur de l'élément d'une étape. */
export function tourSelector(target: string): string {
  return `[data-tour="${target}"]`;
}

/** Profil en clair, tel que la visite le présente. */
export function profileLabel(
  session: Session,
  domainLabel: (code: string) => string = (code) => code,
): string {
  const domain = session.domains.map(domainLabel).join(", ");
  const roles: string[] = [];
  const documents = canContribute(session);
  const catalogue = canContributeToCatalogue(session);
  if (documents && catalogue)
    roles.push(`contributeur du parcours ${domain} (documents et catalogue)`);
  else if (documents) roles.push(`contributeur des documents du parcours ${domain}`);
  else if (catalogue) roles.push(`rédacteur du catalogue pour le parcours ${domain}`);
  if (canReview(session)) roles.push("réviseur du catalogue");
  if (canAdministerSharing(session)) roles.push(`administrateur du parcours ${domain}`);
  if (canGovernDictionary(session)) roles.push("Data Office");
  if (roles.length === 0) roles.push("lecteur");
  if (canBreakGlass(session)) roles.push("habilité au bris de glace");
  return roles.join(", ");
}

/**
 * Étapes de la visite guidée pour le profil connecté : les mêmes règles que le menu, pour ne
 * montrer que les écrans ouverts à l'utilisateur. Affichage seulement : chaque service revérifie
 * les droits.
 */
export function tourSteps(
  session: Session,
  domainLabel: (code: string) => string = (code) => code,
): TourStep[] {
  const steps: TourStep[] = [
    {
      target: "accueil",
      centered: true,
      title: "Bienvenue dans Sijil",
      body: `Sijil est la plateforme documentaire de la banque : chaque document y est classé par type, rattaché à ses clients, conservé selon sa règle de rétention et tracé. Cette visite présente les écrans ouverts à votre profil : ${profileLabel(session, domainLabel)}.`,
    },
  ];
  if (canReadDocuments(session)) {
    steps.push({
      target: "global-search",
      below: true,
      title: "Recherche globale",
      body:
        "Saisissez un identifiant de client, de personne ou de compte, un numéro de pièce ou un mot du document : la recherche parcourt tous les documents que vous pouvez lire et mène à chacun et au dossier de son titulaire. Un dossier regroupe les pièces par famille avec leur validité. Un document d'un autre parcours demande une finalité, enregistrée." +
        (canBreakGlass(session)
          ? " Les documents restreints demandent en plus un motif de bris de glace, tracé et contrôlé."
          : ""),
    });
    steps.push({
      target: "nav-home",
      title: "Accueil",
      body: "Vos dossiers récemment ouverts et les actions de votre profil, dont la complétude d'un dossier à plusieurs parties face à un jeu d'exigences.",
    });
  }
  if (canContribute(session)) {
    steps.push({
      target: "nav-deposit",
      title: "Déposer un document",
      body: "Choisissez le type de document, renseignez ses métadonnées et son titulaire, puis envoyez le fichier. Il passe d'abord en quarantaine (antivirus, format, empreinte) ; il devient consultable dès son admission. Depuis la fiche, vous corrigez les métadonnées ou ajoutez une version.",
    });
  }
  if (canSeeCatalogue(session)) {
    steps.push({
      target: "nav-catalogue",
      title: "Catalogue des types",
      body: canContributeToCatalogue(session)
        ? "Le plan de classement : chaque type de document décrit, rubrique par rubrique, ses métadonnées (choisies dans le dictionnaire), sa conservation, son stockage, ses traitements et sa sensibilité. La politique de rétention et la base légale sont facultatives tant que la conformité ne les a pas validées. Vous rédigez une nouvelle version, la soumettez aux contrôles, puis un réviseur la publie : personne ne publie seul son propre travail."
        : "Le plan de classement : chaque type de document décrit ses métadonnées, sa conservation, son stockage et sa sensibilité. Sa fiche montre la définition en formulaires de lecture, version par version, et les champs modifiés entre deux versions.",
    });
    steps.push({
      target: "nav-requirements",
      title: "Exigences documentaires",
      body: canContributeToCatalogue(session)
        ? "Un jeu d'exigences liste les pièces attendues pour un dossier. Vous le décrivez dans un formulaire, une carte par pièce : types acceptés, parties concernées, fraîcheur, confiance minimale et conditions d'application. Le simulateur montre ce qui manquerait à un client avant toute publication."
        : "Un jeu d'exigences liste les pièces attendues pour un dossier (par exemple une pièce d'identité valide du titulaire), avec les parties concernées et la fraîcheur demandée.",
    });
    steps.push({
      target: "nav-dictionary",
      title: "Dictionnaire de métadonnées",
      body: canGovernDictionary(session)
        ? "Vous tenez les termes que les types de document demandent au dépôt : créez-les, modifiez-les, dépréciez-les ou retirez-les depuis cet écran. Nom technique et format ne changent plus après la création : un changement de sens crée un nouveau terme et déprécie l'ancien."
        : "Les métadonnées communes à tous les types : nom technique, format, contraintes et classification des données personnelles. Vous consultez chaque terme ; le Data Office les tient, et un type ne choisit que des termes actifs.",
    });
  }
  if (canReview(session)) {
    steps.push({
      target: "nav-reviews",
      title: "File de revue",
      body: "Les versions soumises attendent votre décision : approuver avec une date d'effet, ou demander des modifications avec un motif. Vous publiez aussi les jeux d'exigences rédigés par les parcours.",
    });
  }
  if (canAdministerSharing(session)) {
    steps.push({
      target: "nav-sharing",
      title: "Partage 360",
      body: "Choisissez les types de votre parcours qui apparaissent dans le portefeuille client 360. Le partage n'abaisse jamais la protection d'un document : chaque lecteur reste soumis à ses droits sur sa sensibilité.",
    });
  }
  steps.push(
    {
      target: "menu",
      title: "Réduire le menu",
      body: "Cette bascule replie le menu pour gagner de la place : il ne garde que ses icônes, et votre choix est mémorisé dans ce navigateur.",
    },
    {
      target: "utilisateur",
      title: "Votre profil",
      body: "Votre matricule et vos parcours. Le menu suit vos droits ; chaque service les vérifie à nouveau à chaque demande, et chaque consultation est tracée.",
    },
    {
      target: "visite",
      title: "Revoir la visite",
      body: "Relancez cette visite à tout moment depuis ce bouton, sous votre profil.",
    },
  );
  return steps;
}
