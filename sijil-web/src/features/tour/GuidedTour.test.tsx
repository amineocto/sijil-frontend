import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DATA_OFFICE, DOMAIN_ADMIN, REVIEWER } from "@/mocks/catalogue-data";
import { CONTRIBUTOR, READER } from "@/mocks/data";
import { renderAt, seriousViolations } from "@/test/render";
import { stub } from "@/test/setup";
import { hasSeenTour, tourSettings } from "./seen";
import { profileLabel, tourSteps } from "./steps";

const targets = (session: Parameters<typeof tourSteps>[0]) =>
  tourSteps(session).map((s) => s.target);

describe("Visite guidée", () => {
  afterEach(() => {
    localStorage.clear();
    tourSettings.autoStart = false;
  });

  it("ne présente que les écrans ouverts au profil connecté", () => {
    expect(targets(READER)).toEqual([
      "accueil",
      "global-search",
      "nav-home",
      "nav-catalogue",
      "nav-requirements",
      "nav-dictionary",
      "menu",
      "utilisateur",
      "visite",
    ]);
    expect(targets(CONTRIBUTOR)).toContain("nav-deposit");
    expect(targets(CONTRIBUTOR)).not.toContain("nav-reviews");
    expect(targets(REVIEWER)).toContain("nav-reviews");
    expect(targets(REVIEWER)).not.toContain("global-search");
    expect(targets(REVIEWER)).not.toContain("nav-home");
    expect(targets(REVIEWER)).not.toContain("nav-deposit");
    expect(targets(DOMAIN_ADMIN)).toContain("nav-sharing");
    expect(targets(DATA_OFFICE)).toContain("nav-dictionary");
    expect(targets(REVIEWER)).toContain("nav-dictionary");
    expect(tourSteps(DATA_OFFICE).find((s) => s.target === "nav-dictionary")?.body).toContain(
      "dépréciez-les",
    );
    expect(profileLabel(DATA_OFFICE)).toBe("Data Office");
    expect(profileLabel(CONTRIBUTOR)).toBe("contributeur du parcours eer (documents et catalogue)");
    expect(profileLabel({ ...CONTRIBUTOR, roles: ["catalogue-contributor"] })).toBe(
      "rédacteur du catalogue pour le parcours eer",
    );
    expect(profileLabel(READER)).toBe("lecteur");
    expect(profileLabel({ ...READER, roles: [...READER.roles, "sijil-break-glass"] })).toBe(
      "lecteur, habilité au bris de glace",
    );
  });

  it("se lance depuis le menu, avance étape par étape et se ferme, sans violation axe", async () => {
    stub.session = CONTRIBUTOR;
    const user = userEvent.setup();
    const { container } = renderAt("/");

    await user.click(await screen.findByRole("button", { name: "Visite guidée" }));
    const dialog = await screen.findByRole("dialog", { name: "Bienvenue dans Sijil" });
    await waitFor(() => {
      expect(dialog).toHaveTextContent("contributeur du parcours Entrée en relation");
    });
    expect(dialog).toHaveTextContent(`étape 1 sur ${String(tourSteps(CONTRIBUTOR).length)}`);
    expect(within(dialog).getByRole("button", { name: "Suivant" })).toHaveFocus();
    expect(await seriousViolations(container.ownerDocument.body)).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Suivant" }));
    expect(await screen.findByRole("dialog", { name: "Recherche globale" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    expect(await screen.findByRole("dialog", { name: "Accueil" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    expect(await screen.findByRole("dialog", { name: "Déposer un document" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Précédent" }));
    expect(await screen.findByRole("dialog", { name: "Accueil" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fermer la visite" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(hasSeenTour(CONTRIBUTOR.user)).toBe(true);
  });

  it("s'ouvre d'elle-même à la première connexion seulement", async () => {
    tourSettings.autoStart = true;
    stub.session = DOMAIN_ADMIN;
    const user = userEvent.setup();
    const first = renderAt("/");

    const dialog = await screen.findByRole("dialog", { name: "Bienvenue dans Sijil" });
    await waitFor(() => {
      expect(dialog).toHaveTextContent("administrateur du parcours Entrée en relation");
    });
    await user.click(within(dialog).getByRole("button", { name: "Passer la visite" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    first.unmount();

    renderAt("/");
    expect(await screen.findByRole("button", { name: "Visite guidée" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
