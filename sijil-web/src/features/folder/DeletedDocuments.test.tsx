import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { READER } from "@/mocks/data";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";

const DELETED = "2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";
const FOLDER = "/dossiers/client/CLI-42";
const TRASH = `${FOLDER}/supprimes`;
const SERVER_ETAG = '"etag-rendu-par-le-serveur"';

async function deletedRow(): Promise<HTMLElement> {
  const table = await screen.findByRole("table", { name: "Documents supprimés" });
  const row = within(table)
    .getAllByRole("row")
    .find((r) => r.textContent.includes("AB12345"));
  if (!row) throw new Error("document supprimé absent");
  return row;
}

function watchRequests(): string[] {
  const requested: string[] = [];
  server.events.on("request:start", ({ request }) => {
    requested.push(`${request.method} ${new URL(request.url).pathname}`);
  });
  return requested;
}

describe("Documents supprimés d'un dossier", () => {
  beforeEach(() => {
    stub.deleted = [DELETED];
  });
  afterEach(() => {
    server.events.removeAllListeners();
  });

  it("offre l'onglet « Supprimés » au contributeur", async () => {
    renderAt(FOLDER);

    const tab = await screen.findByRole("link", { name: "Supprimés" });

    expect(tab).toHaveAttribute("href", TRASH);
  });

  it("montre chaque document supprimé à l'état « Supprimé » avec « Restaurer », sans violation axe", async () => {
    const { container } = renderAt(TRASH);

    const row = await deletedRow();

    expect(row).toHaveTextContent("Carte d'identité nationale");
    expect(row).toHaveTextContent("Supprimé");
    expect(within(row).getByRole("button", { name: "Restaurer" })).toBeEnabled();
    expect(screen.queryByRole("table", { name: "Pièces" })).not.toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("restaure au clavier avec l'ETag de la fiche lue, retire le document et le confirme", async () => {
    let ifMatch: string | null = null;
    server.use(
      http.get("/api/deleted-documents/:id", ({ params }) =>
        HttpResponse.json(
          { id: params["id"], status: "SOFT_DELETED", lifecycleStatus: "DELETED" },
          { headers: { ETag: SERVER_ETAG } },
        ),
      ),
      http.post("/api/documents/:id/restorations", ({ request }) => {
        ifMatch = request.headers.get("If-Match");
        stub.deleted = [];
        return HttpResponse.json({ documentId: DELETED, status: "ACTIVE", revision: 3 });
      }),
    );
    const requested = watchRequests();
    renderAt(TRASH);
    const user = userEvent.setup();

    within(await deletedRow())
      .getByRole("button", { name: "Restaurer" })
      .focus();
    await user.keyboard("{Enter}");
    const form = await screen.findByRole("form", { name: "Restaurer le document" });
    const reason = within(form).getByRole("textbox", { name: /Motif de la restauration/ });
    await waitFor(() => {
      expect(reason).toHaveFocus();
    });
    await user.keyboard("Suppression par erreur");
    within(form).getByRole("button", { name: "Confirmer la restauration" }).focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText(/Document restauré/)).toBeVisible();
    expect(await screen.findByText("Aucun document supprimé")).toBeVisible();
    expect(ifMatch).toBe(SERVER_ETAG);
    expect(requested).toContain(`GET /api/deleted-documents/${DELETED}`);
  });

  it("demande un motif avant toute restauration", async () => {
    const requested = watchRequests();
    renderAt(TRASH);
    const user = userEvent.setup();

    await user.click(within(await deletedRow()).getByRole("button", { name: "Restaurer" }));
    const form = await screen.findByRole("form", { name: "Restaurer le document" });
    await user.click(within(form).getByRole("button", { name: "Confirmer la restauration" }));

    expect(within(form).getByText("Obligatoire")).toBeVisible();
    expect(requested.filter((r) => r.endsWith("/restorations"))).toEqual([]);
  });

  it("referme le formulaire par « Annuler »", async () => {
    renderAt(TRASH);
    const user = userEvent.setup();

    await user.click(within(await deletedRow()).getByRole("button", { name: "Restaurer" }));
    const form = await screen.findByRole("form", { name: "Restaurer le document" });
    await user.click(within(form).getByRole("button", { name: "Annuler" }));

    expect(screen.queryByRole("form", { name: "Restaurer le document" })).not.toBeInTheDocument();
  });

  it("explique un refus du serveur sans retirer le document", async () => {
    server.use(
      http.post("/api/documents/:id/restorations", () =>
        HttpResponse.json(
          { title: "Refus", status: 412 },
          { status: 412, headers: { "X-Correlation-Id": "corr-412" } },
        ),
      ),
    );
    renderAt(TRASH);
    const user = userEvent.setup();

    await user.click(within(await deletedRow()).getByRole("button", { name: "Restaurer" }));
    const form = await screen.findByRole("form", { name: "Restaurer le document" });
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Erreur");
    await user.click(within(form).getByRole("button", { name: "Confirmer la restauration" }));

    expect(await within(form).findByText(/rechargez la page/)).toBeVisible();
    expect(await deletedRow()).toBeInTheDocument();
  });

  it("dit qu'aucun document n'est supprimé", async () => {
    stub.deleted = [];
    renderAt(TRASH);

    expect(await screen.findByText("Aucun document supprimé")).toBeVisible();
  });

  it("ne montre pas les documents supprimés à un utilisateur sans le rôle contributeur", async () => {
    stub.session = READER;
    const requested = watchRequests();
    renderAt(FOLDER);

    await screen.findByRole("table", { name: "Pièces" });
    expect(screen.queryByRole("link", { name: "Supprimés" })).not.toBeInTheDocument();
    expect(requested.filter((r) => r.includes("/api/deleted-documents"))).toEqual([]);
  });

  it("refuse l'adresse des supprimés à un utilisateur sans le rôle contributeur", async () => {
    stub.session = READER;
    const requested = watchRequests();
    renderAt(TRASH);

    expect(await screen.findByText("Réservé aux contributeurs")).toBeVisible();
    expect(screen.queryByRole("table", { name: "Documents supprimés" })).not.toBeInTheDocument();
    expect(requested.filter((r) => r.includes("/api/deleted-documents"))).toEqual([]);
  });
});
