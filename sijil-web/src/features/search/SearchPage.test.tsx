import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt, seriousViolations } from "@/test/render";

describe("Recherche", () => {
  it("ouvre le dossier de la partie saisie, sans violation axe", async () => {
    const { container, router } = renderAt("/");
    const user = userEvent.setup();

    const form = await screen.findByRole("form", {
      name: "Ouvrir un dossier depuis la recherche",
    });
    expect(await seriousViolations(container)).toEqual([]);
    await user.selectOptions(within(form).getByRole("combobox", { name: "Partie" }), "ACCOUNT");
    await user.type(within(form).getByRole("textbox", { name: /Identifiant/ }), " CPT 7 ");
    await user.click(within(form).getByRole("button", { name: "Ouvrir le dossier" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dossiers/compte/CPT%207");
    });
  });

  it("garde dans l'en-tête de chaque écran une recherche globale, sans choix de partie", async () => {
    const { router } = renderAt("/catalogue");
    const user = userEvent.setup();
    const header = await screen.findByRole("search", { name: "Rechercher dans Sijil" });
    expect(within(header).queryByRole("combobox")).not.toBeInTheDocument();
    await user.type(within(header).getByRole("searchbox"), "CLI-42{Enter}");

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/recherche/plein-texte");
    });
    expect(await screen.findByRole("form", { name: "Recherche globale" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Texte cherché/ })).toHaveValue("CLI-42");
    expect((await screen.findAllByRole("link", { name: "Client CLI-42" }))[0]).toBeInTheDocument();
  });

  it("ne cherche rien depuis l'en-tête sous deux caractères", async () => {
    const { router } = renderAt("/catalogue");
    const user = userEvent.setup();
    const header = await screen.findByRole("search", { name: "Rechercher dans Sijil" });
    await user.type(within(header).getByRole("searchbox"), " a {Enter}");
    expect(router.state.location.pathname).toBe("/catalogue");
  });

  it("propose les dossiers récemment ouverts", async () => {
    sessionStorage.setItem(
      "sijil-recent-folders:T00002",
      JSON.stringify([{ type: "CUSTOMER", id: "C123456", openedAt: "2026-11-24T09:00:00Z" }]),
    );
    renderAt("/");
    const recents = await screen.findByRole("region", { name: "Dossiers récemment ouverts" });
    expect(within(recents).getByRole("link", { name: /Client C123456/ })).toHaveAttribute(
      "href",
      "/dossiers/client/C123456",
    );
    sessionStorage.clear();
  });
});
