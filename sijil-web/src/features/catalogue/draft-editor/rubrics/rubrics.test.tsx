import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt } from "@/test/render";
import { stub } from "@/test/setup";
import { joinPeriod, periodLabel, splitPeriod } from "@/shared/ui/PeriodField";
import { constraintsOf, schemaOf, type Term } from "@/features/catalogue/dictionary/terms";
import { initialTerms } from "@/mocks/catalogue-data";
import { moved, namesOf, required, withTerm, without } from "./metadata";
import { compact, objectOf, omit, stringsOf, text } from "./part";

function definition(): Record<string, unknown> {
  return stub.types.find((t) => t.code === "RIB")?.versions[0]?.definition ?? {};
}

async function openRubric(name: string) {
  const user = userEvent.setup();
  renderAt("/catalogue/types/RIB/brouillon");
  await screen.findByLabelText(/Libellé français/);
  await user.click(screen.getByRole("tab", { name }));
  return { user, panel: screen.getByRole("tabpanel", { name }) };
}

async function save(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Enregistrer" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
}

describe("Rubriques de l'éditeur : conversions", () => {
  it("traduit un terme du dictionnaire en propriété du schéma, comme le catalogue", () => {
    const terms = new Map(initialTerms().map((t) => [t.code, t]));
    const term = (code: string): Term => {
      const found = terms.get(code);
      if (!found) throw new Error(code);
      return found;
    };
    expect(schemaOf(term("expirationDate"))).toEqual({
      type: "string",
      format: "date",
      title: "Date d'expiration",
    });
    expect(schemaOf(term("issuingCountry"))).toEqual({
      type: "string",
      enum: ["MAR", "FRA", "ESP"],
      title: "Pays d'émission",
    });
    expect(schemaOf(term("amount"))).toEqual({ type: "number", minimum: 0, title: "Montant" });
    expect(schemaOf({ ...term("amount"), format: "INTEGER", maximum: 9 })).toMatchObject({
      type: "integer",
      maximum: 9,
    });
    expect(schemaOf({ ...term("amount"), format: "BOOLEAN", minimum: null })).toEqual({
      type: "boolean",
      title: "Montant",
    });
    expect(constraintsOf(term("cinNumber"))).toBe("ex. AB123456");
    expect(constraintsOf(term("documentNumber"))).toBe("200 caractères au plus");
    expect(constraintsOf(term("amount"))).toBe("au moins 0");
    expect(constraintsOf({ ...term("amount"), minimum: null, maximum: 5 })).toBe("au plus 5");
    expect(constraintsOf({ ...term("amount"), maximum: 5 })).toBe("entre 0 et 5");
    expect(constraintsOf(term("issuingCountry"))).toBe("valeurs : MAR, FRA, ESP");
    expect(constraintsOf(term("expirationDate"))).toBe("—");
  });

  it("ajoute, ordonne, exige et retire des métadonnées sans perdre la racine du schéma", () => {
    const [date, , montant] = initialTerms();
    if (!date || !montant) throw new Error("termes absents");
    let schema = withTerm({ $comment: "garder" }, date);
    schema = withTerm(schema, montant);
    expect(namesOf(schema)).toEqual(["expirationDate", "amount"]);
    schema = moved(schema, "amount", -1);
    expect(namesOf(schema)).toEqual(["amount", "expirationDate"]);
    expect(moved(schema, "amount", -1)).toBe(schema);
    schema = required(required(schema, "amount", true), "expirationDate", true);
    expect(schema["required"]).toEqual(["amount", "expirationDate"]);
    schema = without(schema, "amount");
    expect(schema).toEqual({
      type: "object",
      $comment: "garder",
      required: ["expirationDate"],
      properties: {
        expirationDate: { type: "string", format: "date", title: "Date d'expiration" },
      },
    });
    expect(required(schema, "expirationDate", false)).not.toHaveProperty("required");
  });

  it("lit et écrit une durée composée, en années, mois et jours", () => {
    expect(splitPeriod("P10Y")).toEqual({ years: "10", months: "", days: "" });
    expect(splitPeriod("P1Y6M")).toEqual({ years: "1", months: "6", days: "" });
    expect(splitPeriod("P2W3D")).toEqual({ years: "", months: "", days: "17" });
    expect(splitPeriod("10 ans")).toBeNull();
    expect(joinPeriod({ years: "1", months: "6", days: "0" })).toBe("P1Y6M");
    expect(joinPeriod({ years: "", months: "", days: "" })).toBeUndefined();
    expect(periodLabel("P1Y6M")).toBe("1 an 6 mois");
    expect(periodLabel("P10Y1D")).toBe("10 ans 1 jour");
  });

  it("lit les valeurs de la définition avec prudence", () => {
    expect(compact({ a: 1, b: undefined, c: "" })).toEqual({ a: 1 });
    expect(objectOf([1])).toEqual({});
    expect(stringsOf(["a", 2])).toEqual(["a"]);
    expect(text(3)).toBe("3");
    expect(text({})).toBe("");
    expect(omit({ a: 1, b: 2 }, ["b"])).toEqual({ a: 1 });
  });
});

describe("Rubriques de l'éditeur : saisie", () => {
  it("décrit le type, et la fiche affiche la description", async () => {
    const { user, panel } = await openRubric("Identité");
    await user.type(
      within(panel).getByLabelText(/^Description/),
      "  Coordonnées bancaires signées par la banque  ",
    );
    await save(user);
    expect(definition()["description"]).toBe("Coordonnées bancaires signées par la banque");

    cleanup();
    renderAt("/catalogue/types/RIB");
    expect(await screen.findByRole("heading", { name: "Description" })).toBeVisible();
    expect(screen.getByText("Coordonnées bancaires signées par la banque")).toBeVisible();
  });

  it("propose les seules politiques de rétention validées, dans une liste", async () => {
    const { user, panel } = await openRubric("Rétention");
    const policy = within(panel).getByRole("combobox", { name: /Politique de rétention/ });
    await within(policy).findByRole("option", { name: /KYC_10Y/ });
    expect(within(policy).queryByRole("option", { name: /CREDIT_5Y/ })).not.toBeInTheDocument();
    await user.selectOptions(policy, "KYC_10Y");
    await save(user);

    expect(definition()).toMatchObject({ retention: { policy: "KYC_10Y" } });
  });

  it("règle le stockage : emplacement, formats, taille et versions", async () => {
    const { user, panel } = await openRubric("Stockage");
    await user.type(within(panel).getByLabelText(/Emplacement de stockage/), "Identite");
    await user.type(within(panel).getByLabelText(/Taille maximale/), "5");
    await user.click(within(panel).getByRole("checkbox", { name: "PDF" }));
    await user.click(within(panel).getByRole("checkbox", { name: "Image JPEG" }));
    await user.click(within(panel).getByRole("checkbox", { name: "Image JPEG" }));
    await user.type(within(panel).getByLabelText("Autres formats"), "Text/CSV{Enter}");
    await user.click(within(panel).getByRole("button", { name: "Retirer text/csv" }));
    await user.type(within(panel).getByLabelText("Autres formats"), "text/plain");
    await user.click(within(panel).getByRole("button", { name: "Ajouter" }));
    await user.click(within(panel).getByRole("switch", { name: /Recompression/ }));
    await user.click(within(panel).getByRole("switch", { name: /Nouvelles versions/ }));
    await user.type(within(panel).getByLabelText(/Nombre maximal de versions/), "3");
    await save(user);

    expect(definition()).toMatchObject({
      storage: { bucket: "identite", lossyRecompression: true },
      maxSizeMb: 5,
      formats: ["application/pdf", "text/plain"],
      versioning: { allowed: true, max: 3 },
    });
  });

  it("règle les origines et les traitements, détection comprise", async () => {
    const { user, panel } = await openRubric("Traitements");
    await user.click(await within(panel).findByRole("checkbox", { name: "Entrée en relation" }));
    await user.type(
      within(panel).getByRole("textbox", { name: "Canaux de collecte" }),
      "en ligne{Enter}",
    );
    await user.type(within(panel).getByRole("textbox", { name: "Canaux de collecte" }), "agence");
    await user.click(within(panel).getByRole("switch", { name: /prospect/ }));
    await user.click(within(panel).getByRole("switch", { name: /OCR/ }));
    await user.selectOptions(within(panel).getByLabelText("Extraction de champs"), "MRZ");
    expect(within(panel).queryByRole("switch", { name: /PDF\/A/ })).not.toBeInTheDocument();
    await user.click(within(panel).getByRole("switch", { name: "Détection du type" }));
    expect(
      within(panel).getByLabelText(/Mots-clés/),
      "une indication, jamais une valeur qu'on croirait déjà saisie",
    ).toHaveAttribute("placeholder", "Un mot-clé, puis Entrée");
    await user.type(within(panel).getByLabelText(/Mots-clés/), "carte nationale{Enter}");
    await user.type(within(panel).getByLabelText(/Code MRZ/), "id");
    await user.type(within(panel).getByLabelText(/Score minimal/), "0.8");
    await save(user);

    expect(definition()).toMatchObject({
      origins: { domains: ["eer"], channels: ["EN_LIGNE", "AGENCE"], prospect: true },
      processing: {
        ocr: true,
        extraction: "MRZ",
        detection: { enabled: true, keywords: ["carte nationale"], mrz: "ID", minScore: 0.8 },
      },
    });
  });

  it("coche l'antivirus par défaut et le décoche", async () => {
    const { user, panel } = await openRubric("Traitements");
    expect(within(panel).queryByText("L'antivirus est toujours appliqué.")).not.toBeInTheDocument();
    const antivirus = within(panel).getByRole("switch", { name: /^Antivirus/ });
    expect(antivirus).toBeChecked();
    await user.click(antivirus);
    await save(user);

    expect(definition()).toMatchObject({ processing: { antivirus: false } });
    cleanup();
    renderAt("/catalogue/types/RIB");
    expect(await screen.findByText("Antivirus")).toBeInTheDocument();
  });

  it("ne propose le pré-remplissage qu'avec une extraction, rubrique par rubrique", async () => {
    const rib = stub.types.find((t) => t.code === "RIB")?.versions[0];
    if (rib) {
      rib.definition = {
        labels: { fr: "Relevé d'identité bancaire" },
        metadataSchema: {
          type: "object",
          properties: {
            cinNumber: { type: "string", title: "Numéro de CIN" },
            expiryDate: { type: "string", format: "date", title: "Date d'expiration" },
          },
        },
      };
    }
    const { user, panel } = await openRubric("Traitements");
    expect(within(panel).queryByRole("group", { name: "Pré-remplissage" })).not.toBeInTheDocument();

    await user.click(within(panel).getByRole("switch", { name: /OCR/ }));
    await user.selectOptions(within(panel).getByLabelText("Extraction de champs"), "MRZ");
    const prefill = within(panel).getByRole("group", { name: "Pré-remplissage" });
    await user.selectOptions(
      within(prefill).getByLabelText("Numéro de CIN, lu depuis"),
      "documentNumber",
    );
    await user.selectOptions(
      within(prefill).getByLabelText("Date d'expiration, lu depuis"),
      "expiryDate",
    );
    await user.selectOptions(within(prefill).getByLabelText("Date d'expiration, lu depuis"), "");
    await save(user);

    expect(definition()).toMatchObject({
      processing: { ocr: true, extraction: "MRZ", prefill: { cinNumber: "documentNumber" } },
    });
    expect(
      (definition()["processing"] as { prefill: Record<string, string> }).prefill,
    ).not.toHaveProperty("expiryDate");
  });

  it("règle la visibilité, la réutilisation et la correspondance FileNet", async () => {
    const { user, panel } = await openRubric("Sensibilité et visibilité");
    await user.selectOptions(within(panel).getByLabelText(/Sensibilité/), "SENSITIVE");
    await user.click(within(panel).getByRole("switch", { name: /portefeuille client/ }));
    await user.click(within(panel).getByRole("switch", { name: /filiales/ }));
    await user.click(within(panel).getByRole("switch", { name: /Réutilisable/ }));
    await user.click(screen.getByRole("tab", { name: "FileNet" }));
    const filenet = screen.getByRole("tabpanel", { name: "FileNet" });
    await user.type(within(filenet).getByLabelText(/Classe documentaire/), "Kyc");
    await user.type(within(filenet).getByLabelText(/Valeur du type/), "RIB");
    await save(user);

    expect(definition()).toMatchObject({
      sensitivity: "SENSITIVE",
      visibility: { portfolio: true, subsidiaries: true },
      reuse: { allowed: true },
      filenet: { documentClass: "Kyc", typeValue: "RIB" },
    });
  });

  it("calcule la validité d'une durée en années, mois et jours", async () => {
    const { user, panel } = await openRubric("Validité");
    await user.selectOptions(within(panel).getByLabelText(/^Expiration de la pièce/), "COMPUTED");
    await user.type(within(panel).getByLabelText("Durée de validité : mois"), "3");
    await save(user);
    expect(definition()["validity"]).toEqual({ expiresAt: "COMPUTED", duration: "P3M" });
  });

  it("choisit des termes du dictionnaire, les ordonne et signale ceux qui ne sont plus admis", async () => {
    const rib = stub.types.find((t) => t.code === "RIB")?.versions[0];
    if (!rib) throw new Error("RIB absent");
    rib.definition = {
      ...rib.definition,
      metadataSchema: {
        type: "object",
        properties: { inconnu: { type: "string" }, endDate: { type: "string", format: "date" } },
      },
    };
    const { user, panel } = await openRubric("Métadonnées");
    expect(await within(panel).findByText("Hors dictionnaire")).toBeVisible();
    expect(within(panel).getByText("Déprécié")).toBeVisible();
    expect(
      within(panel).queryByRole("option", { name: /Date de fin/ }),
      "un terme déprécié n'est pas proposé",
    ).toBeNull();

    await user.click(within(panel).getByRole("button", { name: "Retirer inconnu" }));
    await user.click(within(panel).getByRole("button", { name: "Retirer Date de fin" }));
    expect(
      within(panel).queryByRole("button", { name: "Ajouter" }),
      "choisir un terme l'ajoute : rien ne se perd si l'on enregistre aussitôt",
    ).toBeNull();
    await user.selectOptions(
      within(panel).getByLabelText("Métadonnée du dictionnaire"),
      "issuingCountry",
    );
    expect(within(panel).getByLabelText("Métadonnée du dictionnaire")).toHaveValue("");
    await user.selectOptions(within(panel).getByLabelText("Métadonnée du dictionnaire"), "amount");
    await user.click(within(panel).getByRole("button", { name: "Monter Montant" }));
    expect(within(panel).getByRole("button", { name: "Monter Montant" })).toBeDisabled();
    await user.click(within(panel).getByRole("button", { name: "Descendre Montant" }));
    const pays = within(panel).getByRole("listitem", { name: /Pays d'émission/ });
    expect(pays).toHaveTextContent("Liste de valeurs · valeurs : MAR, FRA, ESP");
    await user.click(within(pays).getByRole("switch", { name: "Obligatoire au dépôt" }));
    await user.selectOptions(
      within(panel).getByLabelText("Métadonnée du dictionnaire"),
      "salaried",
    );
    const salaried = within(panel).getByRole("listitem", { name: /Salarié/ });
    expect(
      within(salaried).queryByRole("switch", { name: "Obligatoire au dépôt" }),
      "une case à cocher reste facultative",
    ).toBeNull();
    await user.click(within(panel).getByRole("button", { name: "Retirer Salarié" }));
    await save(user);

    expect(definition()["metadataSchema"]).toEqual({
      type: "object",
      required: ["issuingCountry"],
      properties: {
        issuingCountry: { type: "string", enum: ["MAR", "FRA", "ESP"], title: "Pays d'émission" },
        amount: { type: "number", minimum: 0, title: "Montant" },
      },
    });
  });
});
