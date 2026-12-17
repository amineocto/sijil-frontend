import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt, seriousViolations } from "@/test/render";
import { server } from "@/test/setup";
import { isEvaluable } from "@/shared/requirementSets";
import { expectStarred } from "@/test/required";

async function openPanel() {
  const user = userEvent.setup();
  const view = renderAt("/");
  await user.click(await screen.findByRole("link", { name: /Complétude d.un dossier/ }));
  await user.selectOptions(
    await screen.findByRole("combobox", { name: "Jeu d'exigences" }),
    await screen.findByRole("option", { name: /Crédit immobilier particulier/ }),
  );
  await user.type(screen.getByLabelText(/^Identifiant de la partie 1/), "P0012345");
  return { user, ...view };
}

describe("Panneau complétude (L7-05)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("propose d'emblée le jeu publié, sans attendre un choix", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /Complétude d.un dossier/ }));
    const choice = await screen.findByRole("combobox", { name: "Jeu d'exigences" });
    await within(choice).findByRole("option", { name: /Crédit immobilier particulier/ });
    expect(choice).toHaveValue("HOME_LOAN_INDIVIDUAL");
    expect(screen.queryByText(/Choisissez d.abord/)).not.toBeInTheDocument();
  });

  it("évalue un jeu publié pour le titulaire, sans violation axe", async () => {
    const { user, container } = await openPanel();
    expectStarred("Jeu d'exigences");
    expectStarred("Identifiant de la partie 1");
    await user.click(screen.getByRole("button", { name: "Évaluer la complétude" }));

    const table = await screen.findByRole("table", { name: "État des exigences" });
    expect(within(table).getByText("Satisfaite")).toBeVisible();
    expect(within(table).getByText(/CIN \(10\/03\/2031\)/)).toBeVisible();
    expect(screen.getByText("Aucune pièce à demander.")).toBeVisible();
    expect(screen.getByText(/Dossier complet/)).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("liste la pièce à demander quand la CIN est expirée à la date", async () => {
    const { user } = await openPanel();
    await user.type(screen.getByLabelText(/Date d'évaluation/), "2032-01-01");
    await user.click(screen.getByRole("button", { name: "Évaluer la complétude" }));

    expect(await screen.findByText("Expirée")).toBeVisible();
    const toAsk = screen.getByRole("list", { name: "Pièces à demander" });
    expect(await within(toAsk).findByText(/Carte d'identité nationale ou PASSPORT/)).toBeVisible();
    expect(screen.getByText(/Dossier incomplet/)).toBeVisible();
  });

  it("dit que la liste des jeux n'a pas pu être lue, avec sa référence", async () => {
    server.use(
      http.get("/api/requirement-sets", () =>
        HttpResponse.json(
          { title: "Bad Gateway", status: 502 },
          { status: 502, headers: { "X-Correlation-Id": "corr-jeux" } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /Complétude d.un dossier/ }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Jeux d'exigences indisponibles");
    expect(alert).toHaveTextContent("corr-jeux");
    expect(screen.queryByText(/Aucun jeu/)).not.toBeInTheDocument();
  });

  it("demande de choisir un jeu quand aucun n'est publié", async () => {
    server.use(http.get("/api/requirement-sets", () => HttpResponse.json({ items: [] })));
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /Complétude d.un dossier/ }));
    await user.type(await screen.findByLabelText(/^Identifiant de la partie 1/), "P0012345");
    await user.click(screen.getByRole("button", { name: "Évaluer la complétude" }));
    expect(
      await screen.findByRole("combobox", { name: "Jeu d'exigences" }),
    ).toHaveAccessibleDescription(expect.stringContaining("Choisissez un jeu d'exigences"));
  });

  it("prend un client par défaut et décrit le contexte par critère et valeur", async () => {
    const { user } = await openPanel();
    expect(screen.getByRole("combobox", { name: "Partie 1" })).toHaveValue("CUSTOMER");
    expect(document.body).not.toHaveTextContent(/=/);
    await user.click(screen.getByRole("button", { name: "Ajouter un critère" }));
    expectStarred("Critère 1");
    expectStarred("Valeur du critère 1");
    await user.type(screen.getByRole("textbox", { name: "Critère 1" }), "segment");
    await user.type(screen.getByRole("textbox", { name: "Valeur du critère 1" }), "EMPLOYEE");
    await user.click(screen.getByRole("button", { name: "Évaluer la complétude" }));
    expect(await screen.findByRole("table", { name: "État des exigences" })).toBeVisible();
  });

  it("désigne chaque partie par son identifiant (id), et la nomme ainsi dans le résultat", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post("/api/completeness-evaluations", async ({ request }) => {
        sent.push(await request.clone().json());
        return undefined;
      }),
    );
    const { user } = await openPanel();
    await user.click(screen.getByRole("button", { name: "Évaluer la complétude" }));

    const table = await screen.findByRole("table", { name: "État des exigences" });
    expect(sent).toEqual([
      expect.objectContaining({
        parties: [{ kind: "CUSTOMER", id: "P0012345", role: "HOLDER" }],
      }),
    ]);
    expect(within(table).getAllByText("Titulaire · P0012345")[0]).toBeVisible();
  });

  it("tient pour évaluable un jeu publié, ou un brouillon qui suit une version publiée", () => {
    expect(isEvaluable({ status: "PUBLISHED", version: 1 })).toBe(true);
    expect(isEvaluable({ status: "REPLACED", version: 1 })).toBe(true);
    expect(isEvaluable({ status: "DRAFT", version: 2 })).toBe(true);
    expect(isEvaluable({ status: "DRAFT", version: 1 })).toBe(false);
  });

  it("retire une partie ajoutée par erreur, jamais la première", async () => {
    const { user } = await openPanel();
    expect(screen.queryByRole("button", { name: /^Retirer la partie/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ajouter une partie" }));
    await user.type(screen.getByLabelText(/^Identifiant de la partie 2/), "P0099999");
    await user.click(screen.getByRole("button", { name: "Retirer la partie 2" }));
    expect(screen.queryByLabelText(/^Identifiant de la partie 2/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Identifiant de la partie 1/)).toHaveValue("P0012345");
  });
});
