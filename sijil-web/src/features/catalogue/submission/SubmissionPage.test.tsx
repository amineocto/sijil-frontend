import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";

describe("Soumission", () => {
  it("dit d'emblée ce qui reste à compléter, rubrique par rubrique, avec l'onglet à ouvrir", async () => {
    const { container } = renderAt("/catalogue/types/RIB/soumission");
    const pending = await screen.findByRole("region", {
      name: "À compléter avant la soumission",
    });
    expect(within(pending).getByRole("region", { name: "Rétention" })).toHaveTextContent(
      "Rétention : à renseigner",
    );
    expect(within(pending).getByRole("region", { name: "Identité" })).toHaveTextContent(
      "Famille : à renseigner",
    );
    expect(
      within(pending).getByRole("link", { name: "Compléter l'onglet Rétention" }),
    ).toHaveAttribute("href", "/catalogue/types/RIB/brouillon?rubrique=retention");
    expect(
      screen.getByRole("button", { name: "Lancer les contrôles et soumettre" }),
    ).toBeDisabled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("explique ce que vérifient les contrôles et ce qui suit, exigences à part", async () => {
    renderAt("/catalogue/types/CIN/soumission");
    const steps = await screen.findByRole("list", { name: "Ce qui se passe à la soumission" });
    expect(steps).toHaveTextContent(/champs marqués \*/);
    expect(steps).toHaveTextContent(/réviseur du catalogue/);
    expect(steps).toHaveTextContent(/devient déposable/);
    expect(screen.getByText(/ne contrôle pas les jeux d'exigences/)).toBeVisible();
    expect(screen.getByRole("link", { name: "l'écran Exigences" })).toHaveAttribute(
      "href",
      "/catalogue/exigences",
    );
  });

  it("range les contrôles refusés par le serveur dans leur rubrique", async () => {
    server.use(
      http.post("/api/document-types/:code/versions/:version/submissions", () =>
        HttpResponse.json(
          {
            type: "about:blank",
            title: "Contrôles en échec",
            status: 422,
            errors: [{ field: "definition/origins/channels", code: "REQUIRED" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt("/catalogue/types/CIN/soumission");
    await user.click(
      await screen.findByRole("button", { name: "Lancer les contrôles et soumettre" }),
    );

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("region", { name: "Traitements" })).toHaveTextContent(
      "Canaux de collecte : à renseigner",
    );
    expect(
      within(alert).getByRole("link", { name: "Compléter l'onglet Traitements" }),
    ).toHaveAttribute("href", "/catalogue/types/CIN/brouillon?rubrique=processing");
  });

  it("soumet un brouillon complet", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/CIN/soumission");
    await user.click(
      await screen.findByRole("button", { name: "Lancer les contrôles et soumettre" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("état « En revue »");
    expect(stub.types.find((t) => t.code === "CIN")?.versions[0]?.status).toBe("IN_REVIEW");
  });

  it("n'a rien à soumettre pour un type sans brouillon", async () => {
    renderAt("/catalogue/types/LOAN_OFFER/soumission");
    expect(await screen.findByText("Aucun brouillon en cours")).toBeVisible();
  });

  it("signale une modification concurrente et les autres erreurs", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/CIN/soumission");
    const button = await screen.findByRole("button", { name: "Lancer les contrôles et soumettre" });
    const draft = stub.types.find((t) => t.code === "CIN")?.versions[0];
    if (draft) draft.revision = 9;
    await user.click(button);
    expect(await screen.findByText("Le brouillon a été modifié entre-temps")).toBeVisible();

    server.use(
      http.post("/api/document-types/:code/versions/:version/submissions", () =>
        HttpResponse.json(
          { type: "about:blank", title: "Erreur", status: 500, detail: "Panne" },
          { status: 500 },
        ),
      ),
    );
    await user.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
