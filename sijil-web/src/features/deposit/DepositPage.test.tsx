import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { READER } from "@/mocks/data";
import { typePage } from "@/test/typePage";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { receptionFollow } from "@/features/deposit/ReceptionFollow";
import {
  addPieces,
  chooseCin,
  fillCin,
  findPieceRow,
  FROM_FOLDER,
  pdf,
  pieceRow,
  receptionIs,
  stubPreview,
} from "@/test/deposit";

function captureDeposits() {
  const deposits: { key: string | null; body: { parties: unknown; metadata: unknown } }[] = [];
  server.use(
    http.post("/api/documents", async ({ request }) => {
      deposits.push({
        key: request.headers.get("Idempotency-Key"),
        body: (await request.clone().json()) as { parties: unknown; metadata: unknown },
      });
      return undefined;
    }),
  );
  return deposits;
}

beforeEach(stubPreview);

describe("Dépôt en lot", () => {
  it("dépose deux pièces d'un coup et suit leur contrôle", async () => {
    const deposits = captureDeposits();
    const { container } = renderAt("/depot");
    const user = userEvent.setup();
    expect(await screen.findByRole("heading", { name: "Déposer des pièces" })).toBeVisible();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE123456");
    await user.click(pieceRow("rib.pdf"));
    await fillCin(user, "EE654321");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    expect(screen.getByTitle("Aperçu de rib.pdf")).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Déposer les 2 pièces prêtes" }));

    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(await findPieceRow("rib.pdf", "Déposée")).toBeVisible();
    expect(deposits.map((d) => d.body.metadata)).toEqual([
      { documentNumber: "EE123456", recto: false },
      { documentNumber: "EE654321", recto: false },
    ]);
    expect(new Set(deposits.map((d) => d.key)).size).toBe(2);
    expect(
      await screen.findByRole("link", { name: "Ouvrir le document" }, { timeout: 5000 }),
    ).toBeVisible();
  });

  it("reprend le titulaire du dossier", async () => {
    const deposits = captureDeposits();
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    expect(
      await screen.findByRole("heading", { name: "Client CLI-42 · Parcours Entrée en relation" }),
    ).toBeVisible();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));

    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(deposits[0]?.body.parties).toEqual([{ kind: "CUSTOMER", id: "CLI-42", role: "HOLDER" }]);
  });

  it("ne dépose rien sans titulaire", async () => {
    let sessions = 0;
    server.use(
      http.post("/api/upload-sessions", () => {
        sessions++;
        return undefined;
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));

    const holder = screen.getByRole("textbox", { name: /Identifiant du titulaire/ });
    await waitFor(() => {
      expect(holder).toHaveFocus();
    });
    expect(holder).toHaveAttribute("aria-invalid", "true");
    expect(sessions).toBe(0);
  });

  it("ne compte que les pièces prêtes", async () => {
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    expect(await screen.findByRole("button", { name: "Aucune pièce prête" })).toBeDisabled();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    expect(pieceRow("cin.pdf", "À compléter")).toBeVisible();
    await fillCin(user, "EE123456");
    expect(pieceRow("cin.pdf", "Prête")).toBeVisible();
    expect(screen.getByRole("button", { name: "Déposer la pièce prête" })).toBeEnabled();
  });

  it("propose les types publiés du catalogue, page après page", async () => {
    const asked: URLSearchParams[] = [];
    server.use(
      http.get("/api/document-types", ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push(query);
        return HttpResponse.json(
          query.get("cursor") === "page-2"
            ? typePage([{ code: "RIB", label: "Relevé d'identité bancaire", family: "ACCOUNT" }])
            : typePage([{ code: "PASSPORT", label: "Passeport", family: "IDENTITY" }], "page-2"),
        );
      }),
    );
    renderAt("/depot");
    await addPieces(userEvent.setup(), pdf("cin.pdf"));
    expect(await screen.findByRole("option", { name: "Relevé d'identité bancaire" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Passeport" })).toBeVisible();
    expect(asked.map((query) => query.get("cursor"))).toEqual([null, "page-2"]);
  });

  it("regroupe les types par famille, triés par libellé, et les filtre", async () => {
    server.use(
      http.get("/api/document-types", () =>
        HttpResponse.json(
          typePage([
            { code: "RIB", label: "Relevé d'identité bancaire", family: "ACCOUNT" },
            { code: "PASSPORT", label: "Passeport", family: "IDENTITY" },
            { code: "CIN", label: "Carte d'identité nationale", family: "IDENTITY" },
            { code: "NOTE", label: "Note libre", family: null },
          ]),
        ),
      ),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    const select = await screen.findByRole("combobox", { name: /Type de document/ });
    await screen.findByRole("option", { name: "Passeport" });
    const groups = [...select.querySelectorAll("optgroup")].map((g) => ({
      label: g.label,
      options: [...g.querySelectorAll("option")].map((o) => o.textContent),
    }));
    expect(groups).toEqual([
      { label: "Identité", options: ["Carte d'identité nationale", "Passeport"] },
      { label: "Compte", options: ["Relevé d'identité bancaire"] },
      { label: "Autres", options: ["Note libre"] },
    ]);
    await user.type(screen.getByRole("searchbox", { name: "Chercher un type" }), "pass");
    expect(screen.queryByRole("option", { name: "Relevé d'identité bancaire" })).toBeNull();
  });

  it("signale un rejet au contrôle", async () => {
    server.use(receptionIs("TECHNICALLY_REJECTED"));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE1");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await screen.findByText(/n'a pas passé le contrôle/)).toBeInTheDocument();
  });

  it("propose de vérifier à nouveau quand le contrôle dure au-delà du suivi automatique", async () => {
    const maxPolls = receptionFollow.maxPolls;
    receptionFollow.maxPolls = 1;
    let calls = 0;
    server.use(
      http.get("/api/documents/:id/reception", ({ params }) => {
        calls += 1;
        return HttpResponse.json({
          id: params["id"],
          status: calls > 1 ? "ACTIVE" : "QUARANTINED",
          lastVersion: 1,
          pendingVersion: false,
          revision: calls,
        });
      }),
    );
    try {
      renderAt(FROM_FOLDER);
      const user = userEvent.setup();
      await addPieces(user, pdf("cin.pdf"));
      await fillCin(user, "EE123456");
      await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
      expect(await screen.findByText("Contrôle plus long que prévu")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Vérifier à nouveau" }));
      expect(await screen.findByRole("link", { name: "Ouvrir le document" })).toBeInTheDocument();
    } finally {
      receptionFollow.maxPolls = maxPolls;
    }
  });

  it("signale un fichier trop volumineux ou d'un format non admis pour le type", async () => {
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    const big = pdf("gros.pdf");
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await addPieces(user, big, new File(["x"], "note.txt", { type: "text/plain" }));
    await chooseCin(user);
    expect(await screen.findByText(/Fichier trop volumineux : \d+ Mo au plus/)).toBeVisible();
    await user.click(pieceRow("note.txt"));
    await chooseCin(user);
    expect(await screen.findByText(/Format non admis pour ce type/)).toBeVisible();
  });

  it("est réservé aux contributeurs", async () => {
    stub.session = READER;
    renderAt("/depot");
    expect(await screen.findByText("Dépôt réservé aux contributeurs")).toBeInTheDocument();
  });
});
