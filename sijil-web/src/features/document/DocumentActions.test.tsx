import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt } from "@/test/render";
import { server } from "@/test/setup";

const OWN = "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:apercu");
  URL.revokeObjectURL = vi.fn();
});

async function openMetadataForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Modifier les métadonnées" }));
  return screen.findByRole("form", { name: "Modifier les métadonnées" });
}

describe("Actions sur un document", () => {
  it("confirme l'enregistrement des métadonnées", async () => {
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);
    await within(form).findByRole("textbox", { name: /Numéro/ });
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Métadonnées enregistrées.")).toBeVisible();
  });

  it("confirme le dépôt d'une nouvelle version", async () => {
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nouvelle version" }));
    const form = await screen.findByRole("form", { name: "Nouvelle version" });
    const input = form.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("champ fichier absent");
    await user.upload(input, new File(["%PDF-1.7 v2"], "v2.pdf", { type: "application/pdf" }));
    await user.click(within(form).getByRole("button", { name: "Envoyer" }));

    expect(await screen.findByText("Nouvelle version enregistrée.")).toBeVisible();
  });

  it("révise les métadonnées par POST, et garde la clé d'idempotence au nouvel essai", async () => {
    const attempts: { ifMatch: string | null; key: string | null }[] = [];
    server.use(
      http.post("/api/documents/:id/metadata-revisions", ({ request }) => {
        attempts.push({
          ifMatch: request.headers.get("If-Match"),
          key: request.headers.get("Idempotency-Key"),
        });
        return attempts.length === 1
          ? HttpResponse.json({ title: "Indisponible", status: 502 }, { status: 502 })
          : HttpResponse.json({ documentId: "x", metadataRevision: 2, revision: 2 });
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);
    await within(form).findByRole("textbox", { name: /Numéro/ });
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));
    await within(form).findByText("Échec");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Métadonnées enregistrées.")).toBeVisible();
    expect(attempts).toHaveLength(2);
    expect(attempts[0]?.ifMatch).toBe('"v1"');
    expect(attempts[0]?.key).toMatch(/.{8,}/);
    expect(attempts[1]?.key).toBe(attempts[0]?.key);
  });

  it("supprime par POST, avec la révision lue et une clé d'idempotence", async () => {
    let sent: { ifMatch: string | null; key: string | null; body: unknown } | undefined;
    server.use(
      http.post("/api/documents/:id/deletions", async ({ request }) => {
        sent = {
          ifMatch: request.headers.get("If-Match"),
          key: request.headers.get("Idempotency-Key"),
          body: await request.json(),
        };
        return HttpResponse.json({ documentId: "x", status: "SOFT_DELETED", revision: 2 });
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Supprimer" }));
    await user.type(screen.getByRole("textbox", { name: /Motif de la suppression/ }), "Doublon");
    await user.click(screen.getByRole("button", { name: "Confirmer la suppression" }));

    await waitFor(() => {
      expect(sent).toMatchObject({ ifMatch: '"v1"', body: { reason: "Doublon" } });
    });
    expect(sent?.key).toMatch(/.{8,}/);
  });

  it.each([
    ["Modifier les métadonnées", "Modifier les métadonnées"],
    ["Nouvelle version", "Nouvelle version"],
    ["Supprimer", "Supprimer le document"],
  ])("referme le formulaire « %s » par « Annuler »", async (button, form) => {
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: button }));
    const opened = await screen.findByRole("form", { name: form });

    await user.click(within(opened).getByRole("button", { name: "Annuler" }));

    expect(screen.queryByRole("form", { name: form })).not.toBeInTheDocument();
  });

  it("envoie à null une métadonnée vidée", async () => {
    let sent: unknown;
    server.use(
      http.post("/api/documents/:id/metadata-revisions", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({});
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);
    await user.clear(await within(form).findByRole("textbox", { name: /Date d'expiration/ }));
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Date retirée");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(sent).toMatchObject({ metadata: { expirationDate: null } });
    });
  });

  it("n'envoie rien sans le schéma du type, et dit pourquoi", async () => {
    let writes = 0;
    server.use(
      http.get("/api/document-types/:code", () =>
        HttpResponse.json(
          { title: "Indisponible", status: 502 },
          { status: 502, headers: { "X-Correlation-Id": "corr-type" } },
        ),
      ),
      http.post("/api/documents/:id/metadata-revisions", () => {
        writes++;
        return HttpResponse.json({});
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    expect(await within(form).findByText(/corr-type/)).toBeVisible();
    expect(within(form).getByRole("button", { name: "Enregistrer" })).toBeDisabled();
    expect(writes).toBe(0);
  });

  it("relit le tableau du dossier après une action dans le volet", async () => {
    let folderReads = 0;
    server.events.on("request:start", ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/documents" && request.method === "GET") folderReads++;
    });
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Pièces" });
    const line = within(table)
      .getAllByRole("row")
      .find((r) => r.textContent.includes("AB12345"));
    if (!line) throw new Error("pièce absente");
    await user.click(within(line).getByRole("button", { name: "Carte d'identité nationale" }));
    const form = await openMetadataForm(user);
    await within(form).findByRole("textbox", { name: /Numéro/ });
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    const before = folderReads;
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(folderReads).toBeGreaterThan(before);
    });
    server.events.removeAllListeners();
  });
});
