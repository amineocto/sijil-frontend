import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { REVIEWER } from "@/mocks/catalogue-data";
import { renderAt, seriousViolations } from "@/test/render";
import { http, HttpResponse } from "msw";
import { server, stub } from "@/test/setup";
import { tourSettings } from "@/features/tour/seen";

function narrowScreen(below: number) {
  const spy = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
    const max = /max-width: (\d+)px/.exec(query)?.[1];
    return {
      matches: max !== undefined && Number(max) >= below,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList;
  });
  return () => {
    spy.mockRestore();
  };
}

describe("Coquille du poste CRC", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("replie le menu en icônes, garde ses noms accessibles et mémorise le choix", async () => {
    const first = renderAt("/");
    const user = userEvent.setup();
    const toggle = await screen.findByRole("button", { name: "Réduire le menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", "menu-principal");

    await user.click(toggle);
    const expand = screen.getByRole("button", { name: "Déplier le menu" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    expect(within(nav).getByRole("link", { name: "Déposer un document" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Catalogue" })).toHaveAttribute(
      "title",
      "Catalogue",
    );
    expect(screen.getByRole("button", { name: "Visite guidée" })).toBeInTheDocument();
    expect(await seriousViolations(first.container)).toEqual([]);
    first.unmount();

    renderAt("/");
    expect(await screen.findByRole("button", { name: "Déplier le menu" })).toBeInTheDocument();
  });

  it("sous 1024 px, ouvre le menu dans un tiroir qui se referme en suivant un lien", async () => {
    const restore = narrowScreen(1023);
    try {
      const { container } = renderAt("/");
      const user = userEvent.setup();
      expect(
        screen.queryByRole("navigation", { name: "Navigation principale" }),
      ).not.toBeInTheDocument();

      await user.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
      const drawer = screen.getByRole("dialog", { name: "Menu" });
      expect(within(drawer).getByRole("button", { name: "Fermer le menu" })).toHaveFocus();
      expect(await seriousViolations(container.ownerDocument.body)).toEqual([]);

      await user.click(within(drawer).getByRole("link", { name: "Catalogue" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
      });
    } finally {
      restore();
    }
  });

  it("ne propose ni recherche ni dossier à un profil qui ne lit pas les documents, et l'accueille au catalogue", async () => {
    stub.session = REVIEWER;
    const { router } = renderAt("/");

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/catalogue");
    });
    const nav = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(await within(nav).findByRole("link", { name: "Catalogue" })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Accueil" })).not.toBeInTheDocument();
    expect(screen.queryByRole("search", { name: "Rechercher dans Sijil" })).not.toBeInTheDocument();
  });

  it("garde la recherche et le dossier pour un profil qui lit les documents", async () => {
    renderAt("/");

    const nav = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(await within(nav).findByRole("link", { name: "Accueil" })).toBeInTheDocument();
    expect(screen.getByRole("search", { name: "Rechercher dans Sijil" })).toBeInTheDocument();
  });

  it("présente l'utilisateur par son nom et son parcours par son libellé", async () => {
    stub.session = { ...stub.session, name: "Amina Benali" };
    renderAt("/");
    const user = await screen.findByRole("group", { name: "Utilisateur connecté" });
    expect(within(user).getByText("Amina Benali")).toBeInTheDocument();
    expect(
      await within(user).findByText(/contributeur du parcours Entrée en relation/),
    ).toBeInTheDocument();
    expect(user).toHaveTextContent("T00002");
  });

  it("sur écran étroit, ne lance pas la visite d'elle-même", async () => {
    const restore = narrowScreen(900);
    tourSettings.autoStart = true;
    try {
      renderAt("/");
      expect(await screen.findByRole("button", { name: "Ouvrir le menu" })).toBeInTheDocument();
      await import("@/features/tour/GuidedTour");
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(
        screen.queryByRole("dialog", { name: "Bienvenue dans Sijil" }),
      ).not.toBeInTheDocument();
    } finally {
      tourSettings.autoStart = false;
      restore();
    }
  });

  it("lancée depuis le tiroir, ferme le tiroir et ne garde que les étapes visibles", async () => {
    const restore = narrowScreen(900);
    try {
      renderAt("/");
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
      const drawer = await screen.findByRole("dialog", { name: "Menu" });
      await user.click(within(drawer).getByRole("button", { name: "Visite guidée" }));

      const tour = await screen.findByRole("dialog", { name: "Bienvenue dans Sijil" });
      expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
      expect(tour).toHaveTextContent("étape 1 sur 2");
    } finally {
      restore();
    }
  });

  it("dit que le profil n'a pas pu être lu, sans prétendre à un refus de droits", async () => {
    server.use(
      http.get("/api/session", () =>
        HttpResponse.json(
          { title: "Bad Gateway", status: 502 },
          { status: 502, headers: { "X-Correlation-Id": "corr-session" } },
        ),
      ),
    );
    renderAt("/depot");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Votre profil n'a pas pu être lu");
    expect(alert).toHaveTextContent("corr-session");
    expect(within(alert).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    expect(screen.queryByText("Dépôt réservé aux contributeurs")).not.toBeInTheDocument();
  });
});
