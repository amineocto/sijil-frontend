import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { initialDocuments, READER } from "@/mocks/data";
import type { DocumentView } from "@/shared/types";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { choosePurpose, purposeField } from "@/test/purpose";

const OWN = "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";
const OTHER = "/documents/7b0e9f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:apercu");
  URL.revokeObjectURL = vi.fn();
});

function cleanupAndSwitchToBreakGlass() {
  cleanup();
  stub.session = { ...READER, roles: ["sijil-reader", "sijil-break-glass"] };
}

describe("Fiche document", () => {
  it("dit qu'aucun type n'a été reconnu quand la détection ne nomme aucun type", async () => {
    const own = initialDocuments()[0] as DocumentView;
    server.use(
      http.get(`/api/documents/${own.id}`, () =>
        HttpResponse.json(
          { ...own, verification: { status: "TO_VERIFY" } },
          { headers: { ETag: '"v1"' } },
        ),
      ),
    );
    renderAt(OWN);

    await screen.findByText("Type à vérifier");
    const notice = screen
      .getAllByRole("status")
      .find((n) => n.textContent.includes("Type à vérifier"));
    expect(notice).toHaveTextContent(
      "aucun type reconnu dans ce contenu : rien ne confirme « Carte d'identité nationale »",
    );
    expect(notice).not.toHaveTextContent("undefined");
  });

  it("situe le document dans le dossier de son titulaire et range les détails techniques", async () => {
    renderAt(OWN);
    const trail = await screen.findByRole("navigation", { name: "Fil d'Ariane" });
    expect(within(trail).getByRole("link", { name: "Client CLI-42" })).toHaveAttribute(
      "href",
      "/dossiers/client/CLI-42",
    );
    expect(screen.getAllByRole("link", { name: "Client CLI-42" })).toHaveLength(2);
    expect(screen.getByText("N° AB12345 · version 1")).toBeInTheDocument();
    const details = screen.getByText("Code d'intégrité").closest("details");
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute("open");
    expect(within(details as HTMLElement).getByText("Détails techniques")).toBeInTheDocument();
    expect(await screen.findByText("Entrée en relation")).toBeInTheDocument();
    expect(screen.getByText("Carte d'identité nationale, version 2 du type")).toBeInTheDocument();
  });

  it("ouvre le dossier d'une partie d'un clic n'importe où sur sa ligne", async () => {
    const { router } = renderAt(OWN);
    const parties = (await screen.findByRole("heading", { name: "Parties" })).closest("section");
    if (!parties) throw new Error("section des parties absente");
    const link = within(parties).getByRole("link", { name: "Client CLI-42" });
    expect(link, "le lien couvre toute la ligne").toHaveClass("after:absolute", "after:inset-0");
    expect(within(parties).getByText("Titulaire").closest("li")).toHaveClass("relative");
    fireEvent.click(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dossiers/client/CLI-42");
    });
  });

  it("nomme le type détecté par son libellé", async () => {
    server.use(
      http.get("/api/document-types/PASSPORT", () =>
        HttpResponse.json({
          code: "PASSPORT",
          version: 1,
          definition: { labels: { fr: "Passeport" } },
        }),
      ),
    );
    renderAt(OWN);

    await screen.findByText("Type à vérifier");
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "détecté « Passeport », déclaré « Carte d'identité nationale »",
      );
    });
  });

  it("ne lit l'historique, motif compris, qu'à l'ouverture de son onglet", async () => {
    const asked: string[] = [];
    server.events.on("request:start", ({ request }) => {
      asked.push(new URL(request.url).pathname);
    });
    const user = userEvent.setup();
    renderAt(OWN);

    await screen.findByRole("table", { name: "Métadonnées" });
    const history = /\/(versions|metadata-revisions|usages)$/;
    expect(asked.filter((path) => history.test(path))).toEqual([]);
    await user.click(screen.getByRole("tab", { name: "Versions et historique" }));
    await screen.findByRole("table", { name: "Versions" });
    expect(asked.filter((path) => history.test(path))).toHaveLength(3);
    server.events.removeAllListeners();
  });

  it("sépare la suppression des autres actions", async () => {
    renderAt(OWN);
    const edits = await screen.findByRole("group", { name: "Modifier le document" });
    expect(within(edits).getByRole("button", { name: "Nouvelle version" })).toBeInTheDocument();
    expect(within(edits).queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Supprimer" })).toBeInTheDocument();
  });

  it("montre métadonnées, aperçu relayé et historique", async () => {
    const { container } = renderAt(OWN);
    const user = userEvent.setup();

    const metadata = await screen.findByRole("table", { name: "Métadonnées" });
    expect(metadata).toHaveTextContent("AB12345");
    expect(screen.getByText("Type à vérifier")).toBeInTheDocument();
    expect(
      await screen.findByTitle("Aperçu du document Carte d'identité nationale"),
    ).toHaveAttribute("src", "blob:apercu");
    expect(screen.getByRole("status")).toHaveTextContent(
      "un autre type de document que « Carte d'identité nationale »",
    );
    expect(screen.getByRole("status")).not.toHaveTextContent(/PASSPORT|\bCIN\b/);
    expect(await seriousViolations(container)).toEqual([]);

    await user.click(screen.getByRole("tab", { name: "Versions et historique" }));
    expect(await screen.findByRole("table", { name: "Versions" })).toHaveTextContent("courante");
    expect(
      await screen.findByRole("table", { name: "Historique des métadonnées" }),
    ).toHaveTextContent("Dépôt");
    expect(await screen.findByText("Aucun usage")).toBeInTheDocument();
  });

  it("libelle les métadonnées avec le titre que le type définit", async () => {
    renderAt(OWN);

    const metadata = await screen.findByRole("table", { name: "Métadonnées" });

    expect(await within(metadata).findByRole("rowheader", { name: "Numéro" })).toBeInTheDocument();
    expect(within(metadata).queryByText("Document number")).not.toBeInTheDocument();
  });

  it("garde un libellé de repli quand le type n'est pas lisible", async () => {
    server.use(http.get("/api/document-types/:code", () => HttpResponse.json({}, { status: 404 })));
    renderAt(OWN);

    const metadata = await screen.findByRole("table", { name: "Métadonnées" });

    expect(
      await within(metadata).findByRole("rowheader", { name: "Document number" }),
    ).toBeInTheDocument();
  });

  it("signale un document partagé dans le portefeuille client 360 (ADR 0025)", async () => {
    const first = renderAt(OWN);
    expect(await screen.findByRole("table", { name: "Métadonnées" })).toBeInTheDocument();
    expect(screen.queryByText("Partagé dans le portefeuille client")).not.toBeInTheDocument();
    first.unmount();

    const own = stub.documents[0];
    if (!own) throw new Error("document de démonstration absent");
    stub.documents[0] = { ...own, sharedInPortfolio: true };
    renderAt(OWN);
    expect(await screen.findByText("Partagé dans le portefeuille client")).toBeInTheDocument();
  });

  it("demande une finalité pour le document d'un autre parcours, sans actions", async () => {
    renderAt(OTHER);
    const user = userEvent.setup();

    expect(await screen.findByText("Accès à justifier")).toBeInTheDocument();
    expect(screen.queryByText(/X-Access/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));
    expect(screen.getByText("Choisissez pourquoi vous consultez ce document")).toBeVisible();
    await choosePurpose(user, "KYC");
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));

    expect(await screen.findByRole("table", { name: "Métadonnées" })).toHaveTextContent("CD67890");
    expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
  });

  it("dit quel motif d'accès est exigé : la finalité seule, ou l'un des deux au bris de glace", async () => {
    renderAt(OTHER);
    const purpose = await purposeField();
    expect(purpose).toBeRequired();
    expect(
      within(purpose)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual([
      "Choisir une finalité",
      "Relation client",
      "Octroi de crédit",
      "Connaissance du client (KYC)",
    ]);
    cleanupAndSwitchToBreakGlass();
    renderAt(OTHER);
    const group = await screen.findByRole("group", { name: /Au moins un des deux motifs/ });
    expect(within(group).getByRole("combobox", { name: /Finalité/ })).not.toBeRequired();
    expect(within(group).getByRole("textbox", { name: /bris de glace/ })).not.toBeRequired();
    expect(within(group).getByText(/Exigée pour un document d'un autre parcours/)).toBeVisible();
    expect(within(group).getByText(/Exigé pour un document restreint/)).toBeVisible();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));
    expect(
      screen.getByText("Indiquez la finalité, le motif de bris de glace, ou les deux"),
    ).toBeVisible();
  });

  it("dit qu'un document reste introuvable après un motif, au lieu de redemander le motif", async () => {
    server.use(
      http.get("/api/documents/:id", () =>
        HttpResponse.json(
          { type: "about:blank", title: "Introuvable", status: 404 },
          { status: 404, headers: { "X-Correlation-Id": "corr-404" } },
        ),
      ),
    );
    renderAt(OTHER);
    const user = userEvent.setup();

    await choosePurpose(user, "KYC");
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));

    expect(await screen.findByText("Document introuvable, ou motif refusé")).toBeVisible();
    expect(screen.getByText(/corr-404/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Retour à l'accueil" })).toHaveAttribute("href", "/");
    expect(
      screen.queryByRole("button", { name: "Consulter avec ce motif" }),
    ).not.toBeInTheDocument();
  });

  it("signale un aperçu indisponible et permet de réessayer", async () => {
    server.use(
      http.get("/api/documents/:id/preview", () => new HttpResponse(null, { status: 502 })),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("L'aperçu n'est pas disponible.");
    server.use(http.get("/api/documents/:id/preview", () => HttpResponse.error()));
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("modifie les métadonnées avec la révision lue, et signale une révision périmée", async () => {
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Modifier les métadonnées" }));
    const form = await screen.findByRole("form", { name: "Modifier les métadonnées" });
    const numero = await within(form).findByRole("textbox", { name: /Numéro/ });
    await user.clear(numero);
    await user.type(numero, "AB99999");
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(screen.getByRole("table", { name: "Métadonnées" })).toHaveTextContent("AB99999");
    });

    server.use(
      http.post("/api/documents/:id/metadata-revisions", () =>
        HttpResponse.json({ title: "Périmé", status: 412 }, { status: 412 }),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Modifier les métadonnées" }));
    const again = await screen.findByRole("form", { name: "Modifier les métadonnées" });
    await user.type(within(again).getByRole("textbox", { name: /Motif/ }), "Nouvelle correction");
    await user.click(within(again).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText(/rechargez la page/)).toBeInTheDocument();
  });

  it("supprime logiquement avec motif puis restaure avec l'ETag de la fiche supprimée", async () => {
    let ifMatch: string | null = null;
    server.use(
      http.get("/api/deleted-documents/:id", ({ params }) =>
        HttpResponse.json(
          { id: params["id"], lifecycleStatus: "DELETED" },
          { headers: { ETag: '"etag-de-la-fiche-supprimee"' } },
        ),
      ),
      http.post("/api/documents/:id/restorations", ({ request }) => {
        ifMatch = request.headers.get("If-Match");
        stub.deleted = [];
        return HttpResponse.json({ status: "ACTIVE" });
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Supprimer" }));
    await user.type(screen.getByRole("textbox", { name: /Motif de la suppression/ }), "Doublon");
    await user.click(screen.getByRole("button", { name: "Confirmer la suppression" }));

    expect(await screen.findByText("Document supprimé")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /Motif de la restauration/ }), "Erreur");
    await user.click(screen.getByRole("button", { name: "Restaurer" }));
    expect(await screen.findByText("Document restauré.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Supprimer" })).toBeInTheDocument();
    expect(ifMatch).toBe('"etag-de-la-fiche-supprimee"');
  });

  it("contrôle motifs, métadonnées et fichier avant tout envoi", async () => {
    let writes = 0;
    server.use(
      http.post("/api/documents/:id/metadata-revisions", () => {
        writes++;
        return HttpResponse.json({}, { status: 500 });
      }),
      http.post("/api/documents/:id/deletions", () => {
        writes++;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderAt(OWN);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Modifier les métadonnées" }));
    const form = await screen.findByRole("form", { name: "Modifier les métadonnées" });
    const numero = within(form).getByRole("textbox", { name: /Numéro/ });
    await user.clear(numero);
    await user.type(numero, "ab12");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));
    expect(within(form).getByText("Lettres en majuscules attendues : AB12")).toBeVisible();
    expect(within(form).getByText("Obligatoire")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Supprimer" }));
    await user.type(screen.getByRole("textbox", { name: /Motif de la suppression/ }), "ok");
    await user.click(screen.getByRole("button", { name: "Confirmer la suppression" }));
    expect(screen.getByText("Au moins 3 caractères")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Motif de la suppression/ })).toHaveFocus();
    expect(
      screen
        .getAllByRole("alert")
        .some((alert) => alert.textContent.includes("1 champ à corriger")),
    ).toBe(true);
    expect(writes).toBe(0);
  });

  it("dépose une nouvelle version", async () => {
    renderAt(OWN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nouvelle version" }));
    const form = await screen.findByRole("form", { name: "Nouvelle version" });
    const input = form.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("champ fichier absent");
    await user.upload(input, new File(["%PDF-1.7 v2"], "v2.pdf", { type: "application/pdf" }));
    await user.click(within(form).getByRole("button", { name: "Envoyer" }));
    await waitFor(() => {
      expect(screen.queryByRole("form", { name: "Nouvelle version" })).not.toBeInTheDocument();
    });
    expect(stub.documents[0]?.currentVersion).toBe(2);
  });

  it("ne propose aucune action à un lecteur", async () => {
    stub.session = READER;
    stub.session = { ...READER, domains: ["eer"] };
    renderAt(OWN);
    expect(await screen.findByRole("table", { name: "Métadonnées" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
  });
});
