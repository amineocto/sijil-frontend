import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CIN, READER } from "@/mocks/data";
import { renderAt } from "@/test/render";
import { server, stub } from "@/test/setup";
import type { PublishedType } from "@/shared/types";

const TO_VERIFY = "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

const PASSPORT: PublishedType = {
  ...CIN,
  code: "PASSPORT",
  definition: {
    ...CIN.definition,
    labels: { fr: "Passeport" },
    metadataSchema: {
      required: ["passportNumber"],
      properties: { passportNumber: { type: "string", title: "Numéro de passeport" } },
    },
  },
};

function summary(type: PublishedType) {
  return {
    code: type.code,
    label: type.definition.labels?.fr ?? type.code,
    family: "IDENTITY",
    ownerDomain: "eer",
    referentDomain: "eer",
    latest: { version: 1, status: "PUBLISHED" as const },
  };
}

function publishPassport() {
  server.use(
    http.get("/api/document-types/PASSPORT", () => HttpResponse.json(PASSPORT)),
    http.get("/api/document-types", () =>
      HttpResponse.json({
        items: [summary(CIN), summary(PASSPORT)],
        page: { size: 20, hasMore: false },
      }),
    ),
  );
}

async function decision() {
  return screen.findByRole("group", { name: "Décision sur le type" });
}

describe("Décision sur une pièce à vérifier", () => {
  it("confirme le type déclaré avec la version lue et une clé d'idempotence", async () => {
    const sent: { ifMatch: string | null; key: string | null }[] = [];
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && request.url.endsWith("/type-confirmations")) {
        sent.push({
          ifMatch: request.headers.get("If-Match"),
          key: request.headers.get("Idempotency-Key"),
        });
      }
    });
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      within(await decision()).getByRole("button", {
        name: "Confirmer « Carte d'identité nationale »",
      }),
    );

    expect(await screen.findByText("Type confirmé : l'alerte est levée.")).toBeVisible();
    expect(sent).toEqual([{ ifMatch: '"v1"', key: expect.any(String) as string }]);
    server.events.removeAllListeners();
  });

  it("passe au type détecté avec un motif et les métadonnées du type cible", async () => {
    publishPassport();
    let body: unknown;
    server.use(
      http.post("/api/documents/:id/type-changes", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            documentId: "2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11",
            documentType: "PASSPORT",
            typeVersion: 1,
            sensitivity: "SENSITIVE",
            revision: 2,
          },
          { headers: { ETag: '"v2"' } },
        );
      }),
    );
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      await within(await decision()).findByRole("button", { name: "Passer en « Passeport »" }),
    );
    const form = await screen.findByRole("form", { name: "Changer le type" });
    expect(within(form).getByRole("combobox", { name: /Nouveau type/ })).toHaveValue("PASSPORT");
    await user.type(await within(form).findByRole("textbox", { name: /passeport/ }), "P1234567");
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Pièce mal classée");
    await user.click(within(form).getByRole("button", { name: "Changer le type" }));

    expect(await screen.findByText("Type changé.")).toBeVisible();
    expect(body).toEqual({
      documentType: "PASSPORT",
      reason: "Pièce mal classée",
      metadata: { passportNumber: "P1234567" },
    });
  });

  it("ne signale le motif manquant qu'à la soumission, avec une étoile", async () => {
    publishPassport();
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      await within(await decision()).findByRole("button", { name: "Passer en « Passeport »" }),
    );
    const form = await screen.findByRole("form", { name: "Changer le type" });
    const reason = within(form).getByRole("textbox", { name: /Motif/ });
    expect(reason).toBeRequired();
    expect(within(form).queryByText("Obligatoire")).not.toBeInTheDocument();

    await user.click(within(form).getByRole("button", { name: "Changer le type" }));

    expect(await within(form).findAllByText(/Obligatoire/)).not.toHaveLength(0);
    expect(reason).toHaveAccessibleDescription(/Obligatoire/);
  });

  it("explique en clair un changement refusé parce qu'il baisse la protection", async () => {
    publishPassport();
    server.use(
      http.post("/api/documents/:id/type-changes", () =>
        HttpResponse.json(
          {
            type: "https://errors.sijil/422",
            title: "Refus",
            status: 422,
            code: "type-change-not-admitted",
            errors: [{ field: "documentType", code: "SENSITIVITY_DOWNGRADE" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      await within(await decision()).findByRole("button", { name: "Passer en « Passeport »" }),
    );
    const form = await screen.findByRole("form", { name: "Changer le type" });
    await user.type(await within(form).findByRole("textbox", { name: /passeport/ }), "P1234567");
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Pièce mal classée");
    await user.click(within(form).getByRole("button", { name: "Changer le type" }));

    expect(
      await within(form).findByText(/moins protégé que le type actuel/, { exact: false }),
    ).toBeVisible();
  });

  it("montre l'alerte sans les boutons à qui ne peut pas écrire dans le parcours", async () => {
    stub.session = { ...READER, domains: ["eer"] };
    renderAt(TO_VERIFY);

    expect(await screen.findByText(/Le parcours doit vérifier le type/)).toBeVisible();
    expect(screen.queryByRole("group", { name: "Décision sur le type" })).not.toBeInTheDocument();
  });
});

describe("Refus d'un changement de type", () => {
  it("dit en clair qu'un rôle de la pièce n'est pas admis par le type cible", async () => {
    publishPassport();
    server.use(
      http.post("/api/documents/:id/type-changes", () =>
        HttpResponse.json(
          {
            type: "https://errors.sijil/422",
            title: "Refus",
            status: 422,
            code: "type-change-not-admitted",
            errors: [{ field: "parties", code: "ROLE_NOT_ALLOWED:CO_HOLDER" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      await within(await decision()).findByRole("button", { name: "Passer en « Passeport »" }),
    );
    const form = await screen.findByRole("form", { name: "Changer le type" });
    await user.type(await within(form).findByRole("textbox", { name: /passeport/ }), "P1234567");
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Pièce mal classée");
    await user.click(within(form).getByRole("button", { name: "Changer le type" }));

    expect(await within(form).findByText(/Rôle non admis pour ce type : CO_HOLDER/)).toBeVisible();
  });
});

describe("Bandeau de décision (avis Gemini et Nano Banana)", () => {
  it("réunit l'alerte et des décisions de même poids dans un seul encadré", async () => {
    publishPassport();
    renderAt(TO_VERIFY);
    const box = await decision();

    expect(
      await within(box).findByText(/détecté « Passeport », déclaré « Carte d'identité nationale »/),
    ).toBeInTheDocument();
    const confirm = within(box).getByRole("button", {
      name: "Confirmer « Carte d'identité nationale »",
    });
    const pass = within(box).getByRole("button", { name: "Passer en « Passeport »" });
    expect(confirm.className).toBe(pass.className);
    expect(screen.getAllByText(/Type à vérifier/)).toHaveLength(1);
  });

  it("propose « Autre type… » pour choisir un type que le traitement n'a pas détecté", async () => {
    publishPassport();
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(await within(await decision()).findByRole("button", { name: "Autre type…" }));

    const form = await screen.findByRole("form", { name: "Changer le type" });
    expect(within(form).getByRole("combobox", { name: /Nouveau type/ })).toHaveValue("");
  });

  it("rappelle la pièce concernée en tête du formulaire, et Annuler reste discret", async () => {
    publishPassport();
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(
      await within(await decision()).findByRole("button", { name: "Passer en « Passeport »" }),
    );

    const form = await screen.findByRole("form", { name: "Changer le type" });
    expect(within(form).getByText("Carte d'identité nationale · N° AB12345")).toBeInTheDocument();
    const cancel = within(form).getByRole("button", { name: "Annuler" });
    const submit = within(form).getByRole("button", { name: "Changer le type" });
    expect(cancel.className).not.toBe(submit.className);
    expect(cancel.className).not.toMatch(/border-orange-300/);
  });
});
