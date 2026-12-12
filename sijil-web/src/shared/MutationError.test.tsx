import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { DATA_OFFICE, DOMAIN_ADMIN } from "@/mocks/catalogue-data";
import { renderAt } from "@/test/render";
import { server, stub } from "@/test/setup";

const REFERENCE = "corr-echec-42";

function failing(status: number) {
  return () =>
    HttpResponse.json(
      { title: "Refus", status, detail: "Le service a refusé l'opération." },
      { status, headers: { "X-Correlation-Id": REFERENCE } },
    );
}

async function expectReference() {
  const alerts = await screen.findAllByRole("alert");
  expect(alerts.some((alert) => alert.textContent.includes(REFERENCE))).toBe(true);
}

describe("Échec d'une écriture", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("donne la référence de l'incident à l'évaluation de complétude d'un dossier", async () => {
    server.use(http.post("/api/completeness-evaluations", failing(502)));
    renderAt("/dossiers/client/CLI-42/completude");
    await expectReference();
  });

  it("donne la référence de l'incident au dépôt", async () => {
    server.use(http.post("/api/documents", failing(502)));
    const user = userEvent.setup();
    renderAt("/depot");
    await user.selectOptions(
      await screen.findByRole("combobox", { name: /Type de document/ }),
      await screen.findByRole("option", { name: "Carte d'identité nationale" }),
    );
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    await screen.findByRole("heading", { name: /Étape 2 sur 4/ });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("champ fichier absent");
    await user.upload(input, new File(["%PDF-1.7 cin"], "cin.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), "EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    await user.click(await screen.findByRole("button", { name: "Déposer" }));
    await expectReference();
  });

  it("donne la référence de l'incident à la décision de partage", async () => {
    stub.session = DOMAIN_ADMIN;
    server.use(http.put("/api/domains/:domain/sharing/:code", failing(502)));
    const user = userEvent.setup();
    renderAt("/catalogue/partage");
    await user.click(
      await screen.findByRole("switch", { name: "Partage de Relevé d'identité bancaire" }),
    );
    await user.click(screen.getByRole("button", { name: "Confirmer" }));
    await expectReference();
  });

  it("rattache au nom technique le refus d'un terme déjà pris", async () => {
    stub.session = DATA_OFFICE;
    server.use(http.post("/api/metadata-terms", failing(409)));
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");
    await user.click(await screen.findByRole("button", { name: "Nouveau terme" }));
    const form = screen.getByRole("form", { name: "Nouveau terme" });
    await user.type(within(form).getByLabelText(/^Nom technique/), "amount");
    await user.type(within(form).getByLabelText(/^Libellé français/), "Montant");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    await expectReference();
    expect(within(form).getByLabelText(/^Nom technique/)).toHaveAccessibleDescription(
      expect.stringContaining("Ce nom technique est déjà pris"),
    );
  });
});
