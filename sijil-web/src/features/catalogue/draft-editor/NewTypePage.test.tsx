import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { expectStarred } from "@/test/required";

describe("Nouveau type", () => {
  it("crée la version 1 en brouillon puis ouvre l'éditeur", async () => {
    const user = userEvent.setup();
    const { container, router } = renderAt("/catalogue/types/nouveau");
    await user.type(await screen.findByLabelText(/Code/), "PASSPORT");
    expectStarred("Parcours référent");
    await user.type(screen.getByLabelText(/Libellé français/), "Passeport");
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Créer le brouillon" }));

    await screen.findByRole("heading", { name: "Brouillon du type PASSPORT" });
    expect(router.state.location.pathname).toBe("/catalogue/types/PASSPORT/brouillon");
    expect(stub.types.find((t) => t.code === "PASSPORT")?.ownerDomain).toBe("eer");
  });

  it("refuse un code mal formé ou déjà pris", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/nouveau");
    const code = await screen.findByLabelText(/Code/);
    await user.type(code, "cin");
    await user.type(screen.getByLabelText(/Libellé français/), "Carte");
    await user.click(screen.getByRole("button", { name: "Créer le brouillon" }));
    expect(await screen.findByLabelText(/Code/)).toHaveAccessibleDescription(/Majuscule d.abord/);

    await user.clear(code);
    await user.type(code, "CIN");
    await user.click(screen.getByRole("button", { name: "Créer le brouillon" }));
    expect(await screen.findByText("Ce code existe déjà")).toBeVisible();
  });

  it("affiche le refus du serveur", async () => {
    const user = userEvent.setup();
    stub.session = { ...stub.session, domains: ["eer", "autre"] };
    renderAt("/catalogue/types/nouveau");
    await user.type(await screen.findByLabelText(/Code/), "NOUVEAU");
    await user.selectOptions(screen.getByLabelText(/^Parcours référent/), "autre");
    await user.type(screen.getByLabelText(/Libellé français/), "Nouveau");
    stub.session = { ...stub.session, domains: ["eer"] };
    await user.click(screen.getByRole("button", { name: "Créer le brouillon" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Accès refusé");
  });

  it("nomme les parcours par leur libellé", async () => {
    renderAt("/catalogue/types/nouveau");
    const referent = await screen.findByLabelText(/^Parcours référent/);
    expect(await within(referent).findByRole("option", { name: "Entrée en relation" })).toHaveValue(
      "eer",
    );
  });

  it("place sous chaque champ le refus du serveur", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("/api/document-types", () =>
        HttpResponse.json(
          {
            type: "about:blank",
            title: "Requête invalide",
            status: 422,
            errors: [
              { field: "referentDomain", code: "UNKNOWN_DOMAIN" },
              { field: "definition/labels/fr", code: "MAXLENGTH" },
            ],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt("/catalogue/types/nouveau");
    await user.type(await screen.findByLabelText(/Code/), "NOUVEAU");
    await user.type(screen.getByLabelText(/Libellé français/), "Nouveau");
    await user.click(screen.getByRole("button", { name: "Créer le brouillon" }));

    expect(await screen.findByLabelText(/^Parcours référent/)).toHaveAccessibleDescription(
      /parcours inconnu/,
    );
    expect(screen.getByLabelText(/Libellé français/)).toHaveAccessibleDescription(/trop long/);
  });
});
