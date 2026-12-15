import { act, screen, waitFor } from "@testing-library/react";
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

  it("ne propose « Document VIP » qu'aux membres du parcours VIP", async () => {
    server.use(receptionIs("ACTIVE"));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await fillCin(user, "EE123456");
    expect(screen.queryByRole("checkbox", { name: "Document VIP" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));
    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(stub.documents.at(-1)?.vip).toBe(false);
  });

  it("dépose un document VIP quand la case est cochée", async () => {
    server.use(receptionIs("ACTIVE"));
    stub.session = { ...CONTRIBUTOR, vipDomainMember: true };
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
