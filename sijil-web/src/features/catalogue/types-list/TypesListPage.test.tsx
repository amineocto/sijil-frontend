import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import type { MockType } from "@/mocks/catalogue-data";

describe("Liste des types", () => {
  it("affiche les types avec leur dernière version et leur statut, sans violation axe", async () => {
    const { container } = renderAt("/catalogue");

    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(5);
    const cin = screen.getByRole("link", { name: "Carte d'identité nationale" });
    expect(cin).toHaveAttribute("href", "/catalogue/types/CIN");
    expect(cin.closest("tr")).toHaveTextContent("CIN");
    expect(cin.closest("tr")).toHaveTextContent("Brouillon");
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("trie les types par libellé, comme ils s'affichent", async () => {
    renderAt("/catalogue");
    const table = await screen.findByRole("table");
    const names = within(table)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "fr")));
  });

  it("filtre pendant la saisie et reflète les filtres dans l'URL", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/catalogue?status=PUBLISHED");
    await screen.findByRole("link", { name: "Offre de prêt" });
    expect(screen.getByRole("link", { name: "Carte d'identité nationale" })).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Relevé d'identité bancaire" }),
    ).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Statut"), "");
    await user.type(screen.getByLabelText(/Recherche \(libellé ou code\)/), "rib");

    await waitFor(() => {
      expect(router.state.location.search).toBe("?q=rib");
    });
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Offre de prêt" })).not.toBeInTheDocument();
    });
    expect(await screen.findByRole("link", { name: "Relevé d'identité bancaire" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Filtrer" })).not.toBeInTheDocument();
  });

  it("n'applique pas une recherche d'un seul caractère, sans message d'erreur pendant la saisie", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/catalogue");
    const field = await screen.findByLabelText(/Recherche \(libellé ou code\)/);
    await user.type(field, "r");
    expect(screen.queryByText("Deux caractères au moins")).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(router.state.location.search).toBe("");
  });

  it("charge la page suivante par curseur", async () => {
    const user = userEvent.setup();
    stub.types = Array.from({ length: 25 }, (_, i) => generated(i));
    renderAt("/catalogue");
    await screen.findByRole("link", { name: "T_00" });
    expect(screen.queryByRole("link", { name: "T_24" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Charger plus" }));

    await screen.findByRole("link", { name: "T_24" });
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
  });

  it("affiche l'état vide", async () => {
    renderAt("/catalogue?q=inexistant");
    expect(await screen.findByRole("heading", { name: "Aucun type de document" })).toBeVisible();
  });

  it("affiche l'erreur avec sa référence et permet de réessayer", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/document-types", () =>
        HttpResponse.json(
          { type: "about:blank", title: "Erreur", status: 503, detail: "Catalogue indisponible" },
          { status: 503, headers: { "X-Correlation-Id": "corr-42" } },
        ),
      ),
    );
    renderAt("/catalogue");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Catalogue indisponible");
    expect(alert).toHaveTextContent("corr-42");

    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    await screen.findByRole("table");
  });

  it("ne propose la création qu'aux contributeurs", async () => {
    stub.session = {
      user: "reader",
      roles: ["catalogue-reader"],
      domains: [],
      vipDomainMember: false,
    };
    renderAt("/catalogue");
    await screen.findByRole("table");
    await waitFor(() => {
      expect(screen.getByLabelText("Utilisateur connecté")).toHaveTextContent("reader");
    });
    expect(screen.queryByRole("link", { name: "Nouveau type" })).not.toBeInTheDocument();
  });
});

function generated(i: number): MockType {
  const code = `T_${String(i).padStart(2, "0")}`;
  return {
    code,
    family: null,
    ownerDomain: "eer",
    referentDomain: "eer",
    versions: [
      {
        version: 1,
        status: "DRAFT",
        effectiveFrom: null,
        submittedBy: null,
        reviewedBy: null,
        reviewReason: null,
        definition: { labels: { fr: code } },
        revision: 0,
      },
    ],
    reuses: [],
  };
}
