import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt } from "@/test/render";

function menuLink(name: string) {
  const nav = screen.getByRole("navigation", { name: "Navigation principale" });
  return within(nav).getByRole("link", { name });
}

describe("Navigation", () => {
  it("nomme l'onglet du navigateur d'après l'écran et porte le focus sur son titre", async () => {
    const { router } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });

    await act(() => router.navigate("/catalogue"));

    const title = await screen.findByRole("heading", { level: 1, name: "Catalogue des types" });
    expect(document.title).toBe("Catalogue des types — Sijil");
    await waitFor(() => {
      expect(title).toHaveFocus();
    });
  });

  it.each([
    ["/catalogue/types/CIN", "Catalogue"],
    ["/dossiers/client/CLI-42", "Accueil"],
    ["/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11", "Accueil"],
    ["/catalogue/exigences/HOME_LOAN_INDIVIDUAL/versions/1", "Exigences"],
  ])("sur %s, le menu marque « %s »", async (path, item) => {
    renderAt(path);
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => {
      expect(menuLink(item)).toHaveAttribute("aria-current", "page");
    });
    const current = within(screen.getByRole("navigation", { name: "Navigation principale" }))
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current).toHaveLength(1);
  });

  it("ramène de la fiche d'un type au catalogue", async () => {
    renderAt("/catalogue/types/CIN");
    const trail = await screen.findByRole("navigation", { name: "Fil d'Ariane" });
    expect(within(trail).getByRole("link", { name: "Catalogue" })).toHaveAttribute(
      "href",
      "/catalogue",
    );
  });

  it("ramène du dépôt pour un client à son dossier", async () => {
    renderAt("/depot?partyType=CUSTOMER&partie=CLI-42");
    const trail = await screen.findByRole("navigation", { name: "Fil d'Ariane" });
    expect(within(trail).getByRole("link", { name: "Client CLI-42" })).toHaveAttribute(
      "href",
      "/dossiers/client/CLI-42",
    );
  });

  it("dit pourquoi une recherche d'un seul caractère ne part pas", async () => {
    const { router } = renderAt("/");
    const user = userEvent.setup();
    const search = await screen.findByRole("search", { name: "Rechercher dans Sijil" });
    await user.type(within(search).getByRole("searchbox"), "a");
    await user.click(within(search).getByRole("button", { name: "Rechercher" }));

    expect(within(search).getByRole("searchbox")).toHaveAccessibleDescription(
      "Saisissez au moins 2 caractères.",
    );
    expect(router.state.location.pathname).toBe("/");
  });
});
