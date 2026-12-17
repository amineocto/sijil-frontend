import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { fieldOfPointer, toDefinition, toValues } from "@/features/catalogue/draft-editor/form";
import { expectStarred } from "@/test/required";

function draftOf(code: string) {
  return stub.types.find((t) => t.code === code)?.versions[0];
}

describe("Éditeur de brouillon", () => {
  it("contrôle la forme de la définition avant d'enregistrer", async () => {
    let puts = 0;
    server.use(
      http.put("/api/document-types/:code/versions/:version", () => {
        puts++;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderAt("/catalogue/types/RIB/brouillon");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("tab", { name: /Stockage/ }));
    const bucket = screen.getByRole("textbox", { name: /Emplacement de stockage/ });
    await user.clear(bucket);
    await user.type(bucket, "e");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText(/Emplacement de stockage : Minuscules, chiffres et -/),
    ).toBeVisible();
    expect(puts).toBe(0);
  });

  it("ne montre rien à compléter avant le premier enregistrement", async () => {
    renderAt("/catalogue/types/RIB/brouillon");
    expect(await screen.findByRole("button", { name: "Enregistrer" })).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "À compléter avant la soumission" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Rétention/ })).not.toHaveAccessibleDescription();
    expect(screen.queryByText(/Le libellé français est obligatoire/)).not.toBeInTheDocument();
  });

  it("dit ce qui reste à compléter après un enregistrement et ouvre l'onglet concerné", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/catalogue/types/RIB/brouillon");
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));
    const pending = await screen.findByRole("region", {
      name: "À compléter avant la soumission",
    });
    expect(pending).toHaveTextContent("Rétention : à renseigner");
    expect(pending).toHaveTextContent("Famille : à renseigner");
    expect(screen.getByRole("tab", { name: /Rétention/ })).toHaveAccessibleDescription(
      "À compléter avant la soumission",
    );
    expect(screen.getByRole("link", { name: "Soumettre" })).not.toHaveAttribute("aria-disabled");
    expect(await seriousViolations(container)).toEqual([]);

    await user.click(within(pending).getByRole("button", { name: "Ouvrir l'onglet Rétention" }));
    expect(screen.getByRole("tab", { name: /Rétention/ })).toHaveAttribute("aria-selected", "true");

    await user.selectOptions(screen.getByLabelText(/^Famille/), "ACCOUNT");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "À compléter avant la soumission" }),
      ).not.toHaveTextContent("Famille");
    });
  });

  it("marque d'une étoile les champs exigés à la soumission, et eux seuls", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    const starred = (label: string) =>
      expect(screen.getByText(label, { selector: "label, legend" })).toHaveTextContent(`${label}*`);
    const plain = (label: string) =>
      expect(screen.getByText(label, { selector: "label, legend" })).toHaveTextContent(
        new RegExp(`^${label}$`),
      );
    await screen.findByRole("tab", { name: /Identité/ });
    ["Libellé français", "Famille", "Niveau de rattachement"].forEach(starred);
    plain("Libellé arabe");
    plain("Rôles des parties attendues");
    const tabs: [RegExp, string[], string[]][] = [
      [/Validité/, ["Expiration de la pièce"], []],
      [/Rétention/, ["Point de départ", "Durée de conservation", "À l'échéance"], ["Base légale"]],
      [
        /Stockage/,
        ["Emplacement de stockage", "Taille maximale d'un fichier (Mo)", "Formats admis"],
        [],
      ],
      [/Traitements/, ["Parcours qui déposent ce type", "Canaux de collecte"], []],
      [/Sensibilité/, ["Sensibilité"], []],
    ];
    for (const [tab, required, optional] of tabs) {
      await user.click(screen.getByRole("tab", { name: tab }));
      required.forEach(starred);
      optional.forEach(plain);
    }
  });

  it("ouvre l'onglet demandé dans l'adresse", async () => {
    renderAt("/catalogue/types/RIB/brouillon?rubrique=processing");
    expect(await screen.findByRole("tab", { name: /Traitements/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("annonce qu'un brouillon complet peut être soumis", async () => {
    renderAt("/catalogue/types/CIN/brouillon");
    expect(
      await screen.findByText("Rien ne manque : le brouillon peut être soumis."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Soumettre" })).not.toHaveAttribute("aria-disabled");
  });

  it("dit qu'il n'y a pas de brouillon, au brouillon comme à la soumission", async () => {
    const draft = draftOf("RIB");
    if (draft) draft.status = "PUBLISHED";
    renderAt("/catalogue/types/RIB/brouillon");
    expect(await screen.findByText("Aucun brouillon en cours")).toBeVisible();
    expect(screen.getByRole("link", { name: "sa fiche" })).toHaveAttribute(
      "href",
      "/catalogue/types/RIB",
    );
    expect(await screen.findByRole("button", { name: "Nouvelle version" })).toBeVisible();
    cleanup();
    renderAt("/catalogue/types/RIB/soumission");
    expect(await screen.findByText("Aucun brouillon en cours")).toBeVisible();
    expect(screen.getByRole("heading", { name: /Soumission du type RIB/ })).toBeVisible();
  });

  it("enregistre le brouillon avec If-Match, sans violation axe", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/catalogue/types/RIB/brouillon");
    const label = await screen.findByLabelText(/Libellé français/);
    expect(label).toHaveValue("Relevé d'identité bancaire");
    expect(await seriousViolations(container)).toEqual([]);

    await user.clear(label);
    await user.type(label, "RIB du client");
    await user.selectOptions(screen.getByLabelText(/^Famille/), "ACCOUNT");
    await user.selectOptions(screen.getByLabelText(/^Niveau de rattachement/), "ACCOUNT");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
    expect(draftOf("RIB")?.definition).toEqual({
      labels: { fr: "RIB du client" },
      family: "ACCOUNT",
      level: "ACCOUNT",
    });

    await user.type(screen.getByLabelText("Libellé anglais"), "Bank details");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(draftOf("RIB")?.revision).toBe(2);
    });
  });

  it("valide en ligne le libellé et compte l'erreur sur sa rubrique", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    const label = await screen.findByLabelText(/Libellé français/);
    await user.clear(label);
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("tab", { name: /Identité/ })).toHaveTextContent("1");
    expect(draftOf("RIB")?.revision).toBe(0);
  });

  it("renseigne la rétention par des champs, durée comprise, sans violation axe", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    await user.click(screen.getByRole("tab", { name: "Rétention" }));
    const panel = screen.getByRole("tabpanel", { name: "Rétention" });

    const policy = within(panel).getByRole("combobox", { name: /Politique de rétention/ });
    await within(policy).findByRole("option", { name: /KYC_10Y/ });
    await user.selectOptions(policy, "KYC_10Y");
    await user.selectOptions(
      within(panel).getByLabelText(/Point de départ/),
      "END_OF_RELATIONSHIP",
    );
    await user.type(within(panel).getByLabelText("Durée de conservation : années"), "10");
    await user.selectOptions(within(panel).getByLabelText(/À l'échéance/), "NONE");
    await user.type(within(panel).getByLabelText(/Base légale/), "Loi 43-05");
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
    expect(draftOf("RIB")?.definition["retention"]).toEqual({
      policy: "KYC_10Y",
      startEvent: "END_OF_RELATIONSHIP",
      duration: "P10Y",
      onExpiry: "NONE",
      legalBasis: "Loi 43-05",
    });
  });

  it("ajoute une métadonnée du dictionnaire et la propose pour la validité", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    await user.click(screen.getByRole("tab", { name: "Métadonnées" }));
    const panel = screen.getByRole("tabpanel", { name: "Métadonnées" });

    await user.selectOptions(
      await within(panel).findByLabelText("Métadonnée du dictionnaire"),
      "expirationDate",
    );
    const field = within(panel).getByRole("listitem", { name: /Métadonnée 1 : Date d'expiration/ });
    await user.click(within(field).getByRole("switch", { name: "Obligatoire au dépôt" }));
    const preview = within(panel).getByRole("group", { name: "Aperçu du formulaire généré" });
    expect(within(preview).getByLabelText(/Date d'expiration/)).toHaveAttribute(
      "placeholder",
      "jj/mm/aaaa",
    );

    await user.click(screen.getByRole("tab", { name: "Validité" }));
    const validity = screen.getByRole("tabpanel", { name: "Validité" });
    await user.selectOptions(
      within(validity).getByLabelText(/^Expiration de la pièce/),
      "FROM_METADATA",
    );
    await user.selectOptions(
      within(validity).getByLabelText(/^Métadonnée qui porte la date d'expiration/),
      "expirationDate",
    );
    expectStarred("Métadonnée qui porte la date d'expiration");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
    const definition = draftOf("RIB")?.definition;
    expect(definition?.["metadataSchema"]).toEqual({
      type: "object",
      required: ["expirationDate"],
      properties: {
        expirationDate: { type: "string", format: "date", title: "Date d'expiration" },
      },
    });
    expect(definition?.["validity"]).toEqual({
      expiresAt: "FROM_METADATA",
      field: "expirationDate",
    });
  });

  it("n'offre ni JSON ni rendu PDF/A, et enregistre une rétention sans politique ni base légale", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    expect(screen.queryByRole("button", { name: /JSON/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/PDF\/A/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Rétention" }));
    const panel = screen.getByRole("tabpanel", { name: "Rétention" });
    expect(within(panel).getByLabelText(/Politique de rétention/)).not.toBeRequired();
    expect(within(panel).getByLabelText(/Base légale/)).not.toBeRequired();
    await user.selectOptions(within(panel).getByLabelText(/Point de départ/), "CREATION");
    await user.type(within(panel).getByLabelText("Durée de conservation : années"), "5");
    await user.selectOptions(within(panel).getByLabelText(/À l'échéance/), "NONE");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
    expect(draftOf("RIB")?.definition["retention"]).toEqual({
      startEvent: "CREATION",
      duration: "P5Y",
      onExpiry: "NONE",
    });
  });

  it("affiche les erreurs du serveur sur le champ ou, à défaut, en liste", async () => {
    const user = userEvent.setup();
    server.use(
      http.put("/api/document-types/:code/versions/:version", () =>
        HttpResponse.json(
          {
            type: "about:blank",
            title: "Définition invalide",
            status: 422,
            errors: [
              { field: "/family", code: "PATTERN" },
              { field: "/inconnu", code: "UNKNOWN" },
            ],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt("/catalogue/types/RIB/brouillon");
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("format incorrect")).toBeVisible();
    expect(screen.getByText("Autre information : UNKNOWN")).toBeVisible();
  });

  it("signale une modification concurrente (412)", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    const draft = draftOf("RIB");
    if (draft) draft.revision = 7;
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText(/modifié entre-temps/)).toBeVisible();
  });

  it("affiche l'aperçu du formulaire de métadonnées", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/CIN/brouillon");
    await user.click(await screen.findByRole("tab", { name: "Métadonnées" }));
    const preview = screen.getByRole("group", { name: "Aperçu du formulaire généré" });
    expect(within(preview).getByLabelText(/Numéro/)).toBeDisabled();
    expect(within(preview).getByLabelText("Date d'expiration")).toHaveAttribute(
      "placeholder",
      "jj/mm/aaaa",
    );
    expect(screen.getByText("Préciser la base légale de la rétention.")).toBeVisible();
  });

  it("ouvre le dernier brouillon du type par le numéro de sa version", async () => {
    const read: string[] = [];
    server.events.on("request:start", ({ request }) => {
      read.push(`${request.method} ${new URL(request.url).pathname}`);
    });
    renderAt("/catalogue/types/CIN/brouillon");
    expect(await screen.findByText("Version 2")).toBeVisible();
    expect(read).toContain("GET /api/document-types/CIN/versions");
    expect(read).toContain("GET /api/document-types/CIN/versions/2");
    server.events.removeAllListeners();
  });

  it("ne rouvre pas une version soumise : elle n'est plus un brouillon", async () => {
    const draft = draftOf("RIB");
    if (draft) draft.status = "SUBMITTED";
    renderAt("/catalogue/types/RIB/brouillon");
    expect(await screen.findByText("Aucun brouillon en cours")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
  });

  it("convertit définition et formulaire dans les deux sens", () => {
    const values = toValues({
      labels: { fr: "A", ar: "ب" },
      level: "INCONNU",
      sensitivity: "SENSITIVE",
      formats: ["application/pdf"],
    });
    expect(values.level).toBe("");
    expect(values.parts["formats"]).toEqual(["application/pdf"]);
    expect(toDefinition(values)).toEqual({
      labels: { fr: "A", ar: "ب" },
      sensitivity: "SENSITIVE",
      formats: ["application/pdf"],
    });
    expect(fieldOfPointer("/labels/fr")).toBe("labelFr");
    expect(fieldOfPointer("/retention/duration")).toBe("parts.retention");
    expect(fieldOfPointer("/autre")).toBeUndefined();
    expect(fieldOfPointer("definition/family")).toBe("family");
    expect(fieldOfPointer("definition/origins/channels")).toBe("parts.origins");
  });

  it("rend telle quelle la définition de chaque type du bouchon", () => {
    for (const type of stub.types) {
      for (const version of type.versions) {
        expect(toDefinition(toValues(version.definition))).toEqual(version.definition);
      }
    }
  });
});
