import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CIN, CONTRIBUTOR } from "@/mocks/data";
import { UPLOAD_CORS, UPLOAD_URL } from "@/mocks/handlers";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import {
  addPieces,
  chooseCin,
  fillCin,
  findPieceRow,
  FROM_FOLDER,
  pdf,
  pieceRow,
  receptionIs,
  refusal,
  stubPreview,
  typeNumber,
} from "@/test/deposit";

beforeEach(stubPreview);

describe("Dépôt en lot : refus, clavier et sortie", () => {
  it("laisse partir les autres pièces quand une est refusée", async () => {
    let posts = 0;
    server.use(
      http.post("/api/documents", () => {
        posts++;
        return posts === 1
          ? refusal([{ field: "metadata/documentNumber", code: "PATTERN" }])
          : undefined;
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE1");
    await user.click(pieceRow("rib.pdf"));
    await fillCin(user, "EE654321");
    await user.click(screen.getByRole("button", { name: "Déposer les 2 pièces prêtes" }));

    expect(await findPieceRow("rib.pdf", "Déposée")).toBeVisible();
    expect(pieceRow("cin.pdf", "À compléter")).toBeVisible();
    expect(pieceRow("cin.pdf")).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("textbox", { name: /Numéro/ })).toHaveAccessibleDescription(
      /Format incorrect pour ce champ/,
    );
    await user.clear(screen.getByRole("textbox", { name: /Numéro/ }));
    await typeNumber(user, "EE123456");
    expect(pieceRow("cin.pdf", "Prête")).toBeVisible();
  });

  it("dit pourquoi l'envoi a échoué et renvoie avec une nouvelle adresse d'envoi", async () => {
    const sessionKeys: (string | null)[] = [];
    let puts = 0;
    server.use(
      http.post("/api/upload-sessions", ({ request }) => {
        sessionKeys.push(request.headers.get("Idempotency-Key"));
        return undefined;
      }),
      http.put(UPLOAD_URL, () => {
        puts++;
        return new HttpResponse(null, { status: puts === 1 ? 403 : 200, headers: UPLOAD_CORS });
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));

    expect(await screen.findByText("Envoi refusé par le stockage (403).")).toBeVisible();
    expect(pieceRow("cin.pdf", "Refusée")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Renvoyer ce fichier" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(sessionKeys).toHaveLength(2);
    expect(sessionKeys[0]).not.toBe(sessionKeys[1]);
  });

  it("passe à la pièce suivante par Entrée et dépose par Ctrl Entrée", async () => {
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE123456");
    await user.keyboard("{Enter}");
    expect(pieceRow("rib.pdf")).toHaveAttribute("aria-current", "true");
    await fillCin(user, "EE654321");
    await user.keyboard("{Control>}{Enter}{/Control}");

    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(await findPieceRow("rib.pdf", "Déposée")).toBeVisible();
  });

  it("demande confirmation avant de quitter un lot non déposé", async () => {
    const { router } = renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await act(async () => {
      await router.navigate("/");
    });
    expect(await screen.findByRole("alertdialog", { name: "Quitter le dépôt ?" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Rester sur le dépôt" }));
    expect(pieceRow("cin.pdf")).toBeVisible();
  });

  it("fait choisir le canal quand le type en admet plusieurs", async () => {
    let channel: unknown;
    server.use(
      http.get("/api/document-types/:code", () =>
        HttpResponse.json({
          ...CIN,
          definition: { ...CIN.definition, origins: { channels: ["BRANCH", "ONLINE"] } },
        }),
      ),
      http.post("/api/upload-sessions", async ({ request }) => {
        channel = ((await request.clone().json()) as { channel: unknown }).channel;
        return undefined;
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Canal de réception" }),
      "En ligne",
    );
    await typeNumber(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    await waitFor(() => {
      expect(channel).toBe("ONLINE");
    });
  });

  it("retire la pièce affichée et passe à la suivante", async () => {
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    expect(screen.getByRole("heading", { name: "Aperçu · cin.pdf" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retirer cin.pdf" }));
    expect(screen.getByRole("heading", { name: "Aperçu · rib.pdf" })).toBeVisible();
    const queue = screen.getByRole("list", { name: "Pièces à déposer" });
    expect(within(queue).getAllByRole("listitem")).toHaveLength(1);
  });

  it("propose « Document VIP » à tout déposant, décoché par défaut", async () => {
    server.use(receptionIs("ACTIVE"));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    expect(screen.getByRole("checkbox", { name: "Document VIP" })).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(stub.documents.at(-1)?.vip).toBe(false);
  });

  it("dépose un document VIP quand la case est cochée, même hors du parcours VIP", async () => {
    server.use(receptionIs("ACTIVE"));
    stub.session = { ...CONTRIBUTOR, vipDomainMember: false };
    const { container } = renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("checkbox", { name: "Document VIP" }));
    expect(screen.getByText(/lisible seulement par le parcours VIP/)).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(stub.documents.at(-1)?.vip).toBe(true);
  });
});

describe("Dépôt en lot : corrections de la relecture", () => {
  it("fige les pièces d'un passage : une pièce en attente ne se modifie plus", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let puts = 0;
    server.use(
      http.put(UPLOAD_URL, async () => {
        puts++;
        if (puts === 1) await gate;
        return new HttpResponse(null, { status: 200, headers: UPLOAD_CORS });
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE123456");
    await user.click(pieceRow("rib.pdf"));
    await fillCin(user, "EE654321");
    await user.click(screen.getByRole("button", { name: "Déposer les 2 pièces prêtes" }));
    await waitFor(() => {
      expect(puts).toBe(1);
    });

    expect(pieceRow("rib.pdf", "Envoi")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Numéro/ })).toBeDisabled();
    release();
    expect(await findPieceRow("rib.pdf", "Déposée")).toBeVisible();
  });

  it("fige le titulaire dès que le passage commence (AUD-20261217-F1)", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.put(UPLOAD_URL, async () => {
        await gate;
        return new HttpResponse(null, { status: 200, headers: UPLOAD_CORS });
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-1");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Envoi")).toBeVisible();

    expect(screen.queryByRole("textbox", { name: /Identifiant du titulaire/ })).toBeNull();
    expect(screen.getByRole("heading", { name: /CLI-1/ })).toBeVisible();
    release();
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(stub.documents.at(-1)?.parties).toEqual([
      expect.objectContaining({ id: "CLI-1", role: "HOLDER" }),
    ]);
  });

  it("garde le titulaire du lot une fois une pièce déposée", async () => {
    renderAt("/depot");
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-1");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();

    expect(screen.queryByRole("textbox", { name: /Identifiant du titulaire/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Déposer pour un autre titulaire" })).toBeNull();
    expect(screen.getByRole("heading", { name: /^Client CLI-1 · Parcours/ })).toBeVisible();
    expect(screen.getByRole("link", { name: "Nouveau dépôt" })).toBeVisible();
  });

  it("rouvre une nouvelle session d'envoi après tout échec du dépôt", async () => {
    const sessionKeys: (string | null)[] = [];
    let posts = 0;
    server.use(
      http.post("/api/upload-sessions", ({ request }) => {
        sessionKeys.push(request.headers.get("Idempotency-Key"));
        return undefined;
      }),
      http.post("/api/documents", () => {
        posts++;
        return posts === 1
          ? HttpResponse.json(
              { title: "Indisponible", status: 503 },
              { status: 503, headers: { "Content-Type": "application/problem+json" } },
            )
          : undefined;
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Refusée")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Renvoyer ce fichier" }));

    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(sessionKeys).toHaveLength(2);
    expect(sessionKeys[0]).not.toBe(sessionKeys[1]);
  });

  it("montre un refus du serveur sur le titulaire dans le bandeau, et le lève quand il change", async () => {
    let posts = 0;
    server.use(
      http.post("/api/documents", () => {
        posts++;
        return posts === 1 ? refusal([{ field: "parties", code: "UNKNOWN" }]) : undefined;
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"), pdf("rib.pdf"));
    await fillCin(user, "EE123456");
    await user.click(pieceRow("rib.pdf"));
    await fillCin(user, "EE654321");
    await user.click(screen.getByRole("button", { name: "Déposer les 2 pièces prêtes" }));

    const holder = await screen.findByRole("textbox", { name: /Identifiant du titulaire/ });
    expect(holder).toHaveAccessibleDescription(/Client inconnu/);
    expect(posts).toBe(1);
    await user.clear(holder);
    await user.type(holder, "CLI-43");
    expect(holder).not.toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: "Déposer les 2 pièces prêtes" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(await findPieceRow("rib.pdf", "Déposée")).toBeVisible();
  });

  it("dit pourquoi une pièce est refusée quand le refus ne porte sur aucun champ affiché", async () => {
    server.use(http.post("/api/documents", () => refusal([{ field: "folder", code: "CLOSED" }])));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));

    expect(await findPieceRow("cin.pdf", "Refusée")).toBeVisible();
    expect(screen.getByText(/Autre information : CLOSED/)).toBeVisible();
  });

  it("demande confirmation avant de recommencer un dépôt par le menu", async () => {
    const { router } = renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await act(async () => {
      await router.navigate("/depot");
    });
    expect(await screen.findByRole("alertdialog", { name: "Quitter le dépôt ?" })).toBeVisible();
  });
});
