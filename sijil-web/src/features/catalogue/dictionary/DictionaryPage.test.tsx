import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { DATA_OFFICE, SESSION } from "@/mocks/catalogue-data";
import { termProblems } from "@/features/catalogue/dictionary/termValues";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { expectStarred } from "@/test/required";

describe("Dictionnaire de métadonnées (ADR 0038)", () => {
  it("se lit par tous, se filtre, et ne s'écrit pas sans le rôle Data Office, sans violation axe", async () => {
    stub.session = SESSION;
    const user = userEvent.setup();
    const { container } = renderAt("/catalogue/dictionnaire");

    const table = await screen.findByRole("table", { name: "Termes du dictionnaire" });
    const cin = within(table).getByRole("row", { name: /cinNumber/ });
    expect(cin).toHaveTextContent("Numéro de CIN");
    expect(cin).toHaveTextContent("Personnelle");
    expect(within(table).getByRole("row", { name: /endDate/ })).toHaveTextContent("Déprécié");
    expect(cin).toHaveTextContent("ex. AB123456");
    expect(cin).not.toHaveTextContent("^[A-Z]");
    const labels = within(table)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "fr")));
    expect(screen.queryByRole("button", { name: "Nouveau terme" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /, modifier$/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dictionnaire" })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);

    await user.type(screen.getByLabelText("Rechercher"), "date");
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    await user.selectOptions(screen.getByLabelText("Statut"), "DEPRECATED");
    expect(within(table).getByRole("row", { name: /endDate/ })).toBeVisible();
    expect(within(table).queryByRole("row", { name: /expirationDate/ })).toBeNull();
    await user.type(screen.getByLabelText("Rechercher"), "zzz");
    expect(screen.getByText("Aucun terme ne correspond à la recherche.")).toBeVisible();
  });

  it("un profil hors Data Office consulte un terme en lecture seule", async () => {
    stub.session = SESSION;
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");

    expect(await screen.findByText("Dictionnaire tenu par le Data Office")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: /cinNumber, consulter$/ }));
    const form = await screen.findByRole("form", { name: "Terme cinNumber" });
    expect(within(form).getByLabelText(/Libellé français/)).toBeDisabled();
    expect(within(form).getByLabelText(/Libellé français/)).toHaveValue("Numéro de CIN");
    expect(within(form).queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
    await user.click(within(form).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("form", { name: "Terme cinNumber" })).not.toBeInTheDocument();
  });

  it("le Data Office crée un terme à liste de valeurs, et un code pris est refusé", async () => {
    stub.session = DATA_OFFICE;
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");

    await user.click(await screen.findByRole("button", { name: "Nouveau terme" }));
    const form = screen.getByRole("form", { name: "Nouveau terme" });
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));
    expect(within(form).getByText(/Une minuscule puis lettres/)).toBeVisible();
    expect(within(form).getByText("Obligatoire")).toBeVisible();

    await user.type(within(form).getByLabelText(/^Nom technique/), "maritalStatus");
    await user.type(within(form).getByLabelText(/^Libellé français/), "Situation familiale");
    await user.selectOptions(within(form).getByLabelText(/^Format/), "ENUM");
    expectStarred("Valeurs permises");
    await user.type(
      within(form).getByRole("textbox", { name: "Valeurs permises" }),
      "CELIBATAIRE{Enter}",
    );
    await user.type(
      within(form).getByRole("textbox", { name: "Valeurs permises" }),
      "MARIE{Enter}",
    );
    await user.selectOptions(within(form).getByLabelText(/^Donnée personnelle/), "SENSITIVE");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Situation familiale (maritalStatus) est actif",
    );
    expect(stub.terms.find((t) => t.code === "maritalStatus")).toMatchObject({
      format: "ENUM",
      values: ["CELIBATAIRE", "MARIE"],
      personalData: "SENSITIVE",
      updatedBy: "data-office.demo",
    });

    await user.click(screen.getByRole("button", { name: "Nouveau terme" }));
    const again = screen.getByRole("form", { name: "Nouveau terme" });
    await user.type(within(again).getByLabelText(/^Nom technique/), "amount");
    await user.type(within(again).getByLabelText(/^Libellé français/), "Montant");
    await user.selectOptions(within(again).getByLabelText(/^Format/), "NUMBER");
    await user.type(within(again).getByLabelText("Minimum"), "0");
    await user.type(within(again).getByLabelText("Maximum"), "10");
    await user.click(within(again).getByRole("button", { name: "Enregistrer" }));
    expect(await within(again).findByRole("alert")).toHaveTextContent("existe déjà");
    await user.click(within(again).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("form", { name: "Nouveau terme" })).not.toBeInTheDocument();
  });

  it("place sous le champ en cause le refus du serveur", async () => {
    stub.session = DATA_OFFICE;
    server.use(
      http.post("/api/metadata-terms", () =>
        HttpResponse.json(
          {
            type: "about:blank",
            title: "Requête invalide",
            status: 422,
            errors: [{ field: "labelFr", code: "SIZE" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");
    await user.click(await screen.findByRole("button", { name: "Nouveau terme" }));
    const form = screen.getByRole("form", { name: "Nouveau terme" });
    await user.type(within(form).getByLabelText(/^Nom technique/), "nickname");
    await user.type(within(form).getByLabelText(/^Libellé français/), "Surnom");
    await user.selectOptions(within(form).getByLabelText(/^Donnée personnelle/), "NONE");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await within(form).findByLabelText(/^Libellé français/)).toHaveAccessibleDescription(
      /longueur hors limites/,
    );
  });

  it("le Data Office modifie un terme à sa révision et le déprécie ; son code et son format ne changent pas", async () => {
    stub.session = DATA_OFFICE;
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");

    await user.click(await screen.findByRole("button", { name: /cinNumber, modifier$/ }));
    const form = await screen.findByRole("form", { name: "Modification du terme cinNumber" });
    expect(within(form).getByLabelText(/^Nom technique/)).toHaveAttribute("readonly");
    expect(within(form).getByLabelText(/^Format/)).toBeDisabled();
    expect(within(form).getByLabelText("Motif")).toHaveValue("^[A-Z]{1,2}[0-9]{1,6}$");
    await user.type(within(form).getByLabelText("Longueur maximale"), "8");
    await user.type(within(form).getByLabelText(/^Définition/), "Numéro de la CIN électronique.");
    await user.type(within(form).getByLabelText(/^Propriété FileNet/), "AWB_NumCin");
    await user.selectOptions(within(form).getByLabelText(/^Statut/), "DEPRECATED");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent("est déprécié");
    expect(stub.terms.find((t) => t.code === "cinNumber")).toMatchObject({
      revision: 1,
      status: "DEPRECATED",
      maxLength: 8,
      definition: "Numéro de la CIN électronique.",
      filenetProperty: "AWB_NumCin",
    });

    await user.click(screen.getByRole("button", { name: /amount, modifier$/ }));
    const stale = await screen.findByRole("form", { name: "Modification du terme amount" });
    const amount = stub.terms.find((t) => t.code === "amount");
    if (amount) amount.revision = 5;
    await user.click(within(stale).getByRole("button", { name: "Enregistrer" }));
    expect(await within(stale).findByRole("alert")).toHaveTextContent(
      "a changé depuis son affichage : rechargez-le",
    );
  });

  it("demande une confirmation avant de retirer un terme, et rien ne part si on annule", async () => {
    stub.session = DATA_OFFICE;
    const user = userEvent.setup();
    renderAt("/catalogue/dictionnaire");

    await user.click(await screen.findByRole("button", { name: /cinNumber, modifier$/ }));
    const form = await screen.findByRole("form", { name: "Modification du terme cinNumber" });
    await user.selectOptions(within(form).getByLabelText(/^Statut/), "WITHDRAWN");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    const confirmation = screen.getByRole("alertdialog", { name: /^Retirer le terme / });
    expect(confirmation).toHaveTextContent("Cette action est définitive");
    await user.click(within(confirmation).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(stub.terms.find((t) => t.code === "cinNumber")?.status).toBe("ACTIVE");

    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Retirer le terme" }),
    );
    await screen.findByRole("status");
    expect(stub.terms.find((t) => t.code === "cinNumber")?.status).toBe("WITHDRAWN");
  });

  it("contrôle un terme comme le contrat avant l'envoi", () => {
    const base = {
      code: "cinNumber",
      labelFr: "Numéro",
      labelAr: "",
      labelEn: "",
      definition: "",
      format: "TEXT" as const,
      maxLength: "",
      pattern: "",
      values: [],
      minimum: "",
      maximum: "",
      personalData: "NONE" as const,
      filenetProperty: "",
      status: "ACTIVE" as const,
    };
    expect(termProblems(base, true)).toEqual({});
    expect(termProblems({ ...base, code: "Numero", maxLength: "0", pattern: "[a-" }, true)).toEqual(
      {
        code: "Une minuscule puis lettres et chiffres, sans espace",
        maxLength: "Nombre entier de 1 à 100 000",
        pattern: "Expression régulière invalide",
      },
    );
    expect(termProblems({ ...base, format: "ENUM" }, false)).toEqual({
      values: "Ajoutez au moins une valeur",
    });
    expect(
      termProblems({ ...base, format: "INTEGER", minimum: "5", maximum: "2.5" }, false),
    ).toEqual({ maximum: "Nombre entier attendu" });
    expect(termProblems({ ...base, format: "NUMBER", minimum: "5", maximum: "2" }, false)).toEqual({
      maximum: "Le maximum doit être supérieur ou égal au minimum",
    });
  });
});
