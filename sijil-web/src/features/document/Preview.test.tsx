import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { initialDocuments } from "@/mocks/data";
import type { DocumentView } from "@/shared/types";
import { renderAt } from "@/test/render";
import { server } from "@/test/setup";

const own = initialDocuments()[0] as DocumentView;
const OWN = `/documents/${own.id}`;

const createObjectURL = vi.fn(() => "blob:apercu");

beforeEach(() => {
  createObjectURL.mockClear();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn();
});

function asTiff() {
  server.use(
    http.get(`/api/documents/${own.id}`, () =>
      HttpResponse.json(
        {
          ...own,
          createdAt: "2026-11-20T10:00:00Z",
          content: { ...own.content, mediaType: "image/tiff" },
        },
        { headers: { ETag: '"v1"' } },
      ),
    ),
    http.get("/api/documents/:id/preview", () =>
      HttpResponse.arrayBuffer(new ArrayBuffer(8), { headers: { "Content-Type": "image/tiff" } }),
    ),
  );
}

describe("Aperçu d'un document", () => {
  it("propose d'enregistrer un TIFF sous un nom lisible, sans l'afficher en image", async () => {
    asTiff();
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Télécharger" }));

    const link = await screen.findByRole("link", { name: "Enregistrer le fichier" });
    expect(link).toHaveAttribute("download", "Carte d'identité nationale-2026-11-20.tif");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("ne relit pas l'aperçu au retour sur son onglet", async () => {
    let reads = 0;
    server.use(
      http.get("/api/documents/:id/preview", () => {
        reads++;
        return HttpResponse.text("%PDF-1.7", { headers: { "Content-Type": "application/pdf" } });
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    await screen.findByTitle(/Aperçu du document/);
    await user.click(screen.getByRole("tab", { name: "Versions et historique" }));
    await user.click(screen.getByRole("tab", { name: "Aperçu" }));

    expect(screen.getByTitle(/Aperçu du document/)).toBeInTheDocument();
    expect(reads).toBe(1);
  });

  it("abandonne la lecture d'un aperçu quitté, sans créer d'adresse pour sa réponse tardive", async () => {
    let started = false;
    server.use(
      http.get("/api/documents/:id/preview", async () => {
        started = true;
        await delay(200);
        return HttpResponse.text("%PDF-1.7", { headers: { "Content-Type": "application/pdf" } });
      }),
    );
    const view = renderAt(OWN);
    await waitFor(() => {
      expect(started).toBe(true);
    });
    view.unmount();
    await delay(400);

    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
