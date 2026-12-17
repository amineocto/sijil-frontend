import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CONTRIBUTOR, document, READER } from "@/mocks/data";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { expectStarred } from "@/test/required";

const SHEET = /^Fiche : /;

async function pieceOf(pieces: HTMLElement, text: string): Promise<HTMLElement> {
  const table = await within(pieces).findByRole("table", { name: "Pièces" });
  const line = within(table)
    .getAllByRole("row")
    .find((r) => r.textContent.includes(text));
  if (!line) throw new Error(`ligne « ${text} » absente`);
  return within(line).getByRole("button", { name: "Carte d'identité nationale" });
}

describe("Dossier client", () => {
  it("liste les pièces avec leur famille et leurs étiquettes, sans violation axe", async () => {
    const requested: string[] = [];
    server.events.on("request:start", ({ request }) => {
      requested.push(new URL(request.url).pathname);
    });
    const { container } = renderAt("/dossiers/client/CLI-42");

    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    const table = await within(pieces).findByRole("table", { name: "Pièces" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.textContent.includes("Carte d'identité nationale"))).toBe(true);
    expect(rows.every((r) => r.textContent.includes("Identité"))).toBe(true);
    expect(rows.some((r) => r.textContent.includes("Autre parcours"))).toBe(true);
    expect(rows.some((r) => r.textContent.includes("ou Carte d'identité nationale ?"))).toBe(true);
    expect(screen.getByRole("link", { name: "Déposer pour ce client" })).toHaveAttribute(
      "href",
      "/depot?partyType=CUSTOMER&partie=CLI-42",
    );
    expect(screen.queryByRole("link", { name: "Complétude" })).not.toBeInTheDocument();
    expect(rows.every((r) => r.querySelector('[data-type-icon="CIN"]'))).toBe(true);
    expect(requested.filter((path) => path.endsWith("/thumbnail"))).toEqual([]);
    expect(await seriousViolations(container)).toEqual([]);
    server.events.removeAllListeners();
  });

  it("distingue les pièces par leur numéro, leur statut et leur confidentialité", async () => {
    renderAt("/dossiers/client/CLI-42");
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    const table = await within(pieces).findByRole("table", { name: "Pièces" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    expect(headers).toEqual(expect.arrayContaining(["Statut", "Confidentialité"]));
    expect(headers).not.toContain("État");
    const rows = within(table).getAllByRole("row").slice(1);
    const verified = rows.find((r) => r.textContent.includes("N° AB12345"));
    expect(verified).toBeDefined();
    expect(verified?.textContent).toContain("Sensible");
    expect(rows.some((r) => r.textContent.includes("N° CD67890"))).toBe(true);
    expect(rows.every((r) => !r.textContent.includes("CIN · v1"))).toBe(true);
  });

  it("montre le parcours par son libellé et la partie par une icône", async () => {
    const { container } = renderAt("/dossiers/client/CLI-42");
    await screen.findByRole("table", { name: "Pièces" });
    expect(
      await screen.findByText("Parcours Crédit immobilier · Entrée en relation"),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-party-avatar="CUSTOMER"]')).not.toBeNull();
  });

  it("trouve une pièce par son numéro", async () => {
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    await within(pieces).findByRole("table", { name: "Pièces" });
    await user.type(
      within(pieces).getByRole("searchbox", { name: "Rechercher une pièce" }),
      "cd678",
    );
    expect(within(pieces).getByRole("status")).toHaveTextContent("1 sur 2");
  });

  it("filtre les pièces par texte et par validité", async () => {
    server.use(
      http.get("/api/documents", () =>
        HttpResponse.json({
          items: [
            document("f1", "eer", "STANDARD", { expirationDate: "2020-01-31" }),
            document("f2", "eer", "STANDARD", { expirationDate: "2099-12-31" }),
          ],
          page: { size: 20, hasMore: false },
        }),
      ),
    );
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    await within(pieces).findByRole("table", { name: "Pièces" });

    await user.selectOptions(within(pieces).getByRole("combobox", { name: "Validité" }), "EXPIRED");
    expect(within(pieces).getByRole("status")).toHaveTextContent("1 sur 2");
    expect(within(pieces).getByText("Expirée le 31/01/2020")).toBeInTheDocument();

    await user.selectOptions(within(pieces).getByRole("combobox", { name: "Validité" }), "");
    await user.type(
      within(pieces).getByRole("searchbox", { name: "Rechercher une pièce" }),
      "passeport",
    );
    expect(within(pieces).getByRole("status")).toHaveTextContent("0 sur 2");
  });

  it("signale les pièces expirées ou proches de l'échéance", async () => {
    const soon = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    server.use(
      http.get("/api/documents", () =>
        HttpResponse.json({
          items: [
            document("a1", "eer", "STANDARD", { expirationDate: "2020-01-31" }),
            document("a2", "eer", "STANDARD", { expirationDate: soon }),
            document("a3", "eer", "STANDARD", { expirationDate: "2099-12-31" }),
          ],
          page: { size: 20, hasMore: false },
        }),
      ),
    );
    renderAt("/dossiers/client/CLI-42");
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    expect(await within(pieces).findByText("Expirée le 31/01/2020")).toBeInTheDocument();
    expect(within(pieces).getByText(/^Expire dans (9|10) j$/)).toBeInTheDocument();
    expect(within(pieces).getByText("Valide jusqu'au 31/12/2099")).toBeInTheDocument();
  });

  it("ouvre la fiche en volet, la ferme par Échap et rend le focus à la ligne", async () => {
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    const row = await pieceOf(pieces, "ou Carte d'identité nationale ?");

    await user.click(row);
    const drawer = await screen.findByRole("dialog", { name: SHEET });
    expect(within(drawer).getByRole("button", { name: "Fermer la fiche" })).toHaveFocus();
    expect(
      await within(drawer).findByText(/autre type détecté|« .* » détecté/),
    ).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Ouvrir en pleine page" })).toHaveAttribute(
      "href",
      "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11",
    );

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: SHEET })).not.toBeInTheDocument();
    });
    expect(row).toHaveFocus();
  });

  it("demande la finalité à l'ouverture d'une pièce d'un autre parcours", async () => {
    let purpose: string | null = null;
    server.use(
      http.get("/api/documents/:id", ({ request }) => {
        purpose = decodeURIComponent(request.headers.get("X-Access-Purpose") ?? "");
        return undefined;
      }),
    );
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    const row = await pieceOf(pieces, "Autre parcours");

    await user.click(row);
    const drawer = await screen.findByRole("dialog", { name: SHEET });
    await user.type(
      await within(drawer).findByRole("textbox", { name: /Finalité/ }),
      "Instruction du dossier",
    );
    await user.click(within(drawer).getByRole("button", { name: "Consulter avec ce motif" }));
    expect(
      await within(drawer).findByText("Partagé dans le portefeuille client"),
    ).toBeInTheDocument();
    expect(purpose).toBe("Instruction du dossier");
  });

  it("ne propose le bris de glace qu'au rôle dédié", async () => {
    renderAt("/dossiers/client/CLI-42");
    await screen.findByRole("region", { name: "Pièces du dossier" });
    expect(screen.queryByRole("form", { name: "Bris de glace" })).not.toBeInTheDocument();
  });

  it("relaie le motif de bris de glace pour le rôle dédié", async () => {
    stub.session = { ...READER, roles: ["sijil-reader", "sijil-break-glass"] };
    let reason: string | null = null;
    server.use(
      http.get("/api/documents", ({ request }) => {
        reason = request.headers.get("X-Break-Glass-Reason");
        return undefined;
      }),
    );
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: "Bris de glace" });
    expectStarred("Motif de bris de glace");
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Litige");
    await user.click(
      within(form).getByRole("button", { name: "Inclure les documents restreints" }),
    );
    await waitFor(() => {
      expect(reason).toBe("Litige");
    });
  });

  it("ouvre la fiche avec le bris de glace du dossier, sans redemander le motif", async () => {
    stub.session = { ...CONTRIBUTOR, roles: [...CONTRIBUTOR.roles, "sijil-break-glass"] };
    const reasons: (string | null)[] = [];
    server.use(
      http.get("/api/documents/:id", ({ request }) => {
        reasons.push(decodeURIComponent(request.headers.get("X-Break-Glass-Reason") ?? ""));
        return undefined;
      }),
    );
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: "Bris de glace" });
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Litige");
    await user.click(
      within(form).getByRole("button", { name: "Inclure les documents restreints" }),
    );
    const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
    await user.click(await pieceOf(pieces, "ou Carte d'identité nationale ?"));

    const drawer = await screen.findByRole("dialog", { name: SHEET });
    expect(
      await within(drawer).findByText(/autre type détecté|« .* » détecté/),
    ).toBeInTheDocument();
    expect(within(drawer).queryByRole("textbox", { name: /Motif/ })).not.toBeInTheDocument();
    expect(reasons).toEqual(["Litige"]);
  });

  it("dit pourquoi le bris de glace est refusé sans motif, au lieu de griser le bouton", async () => {
    stub.session = { ...READER, roles: ["sijil-reader", "sijil-break-glass"] };
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: "Bris de glace" });
    const apply = within(form).getByRole("button", { name: "Inclure les documents restreints" });
    expect(apply).toBeEnabled();

    await user.click(apply);
    expect(within(form).getByRole("textbox", { name: /Motif/ })).toHaveAccessibleDescription(
      /Indiquez le motif du bris de glace/,
    );
  });

  it("prévient quand le dossier dépasse ce qui est affiché, au lieu de le tronquer en silence", async () => {
    let page = 0;
    server.use(
      http.get("/api/documents", () => {
        page++;
        const id = `00000000-0000-4000-8000-${String(page).padStart(12, "0")}`;
        return HttpResponse.json({
          items: [document(id, "eer", "STANDARD", { documentNumber: `AB${String(page)}` })],
          page: { size: 1, hasMore: true, nextCursor: `page-${String(page)}` },
        });
      }),
    );
    renderAt("/dossiers/client/CLI-42");

    expect(await screen.findByText("Dossier affiché en partie")).toBeVisible();
    expect(screen.getByText(/plus de 10 documents/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Documents · au moins 10" })).toBeInTheDocument();
    expect(page).toBe(10);
  });

  it("montre la première page aussitôt, et compte « au moins » tant que la suite arrive", async () => {
    let releaseSecondPage: () => void = () => undefined;
    const secondPage = new Promise<void>((resolve) => {
      releaseSecondPage = resolve;
    });
    server.use(
      http.get("/api/documents", async ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        if (cursor) await secondPage;
        const id = cursor
          ? "00000000-0000-4000-8000-000000000002"
          : "00000000-0000-4000-8000-000000000001";
        return HttpResponse.json({
          items: [document(id, "eer", "STANDARD", { documentNumber: cursor ? "AB2" : "AB1" })],
          page: cursor ? { size: 1, hasMore: false } : { size: 1, hasMore: true, nextCursor: "c2" },
        });
      }),
    );
    renderAt("/dossiers/client/CLI-42");

    const table = await screen.findByRole("table", { name: "Pièces" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Documents · au moins 1" })).toBeInTheDocument();

    releaseSecondPage();
    expect(await screen.findByRole("link", { name: "Documents · 2" })).toBeInTheDocument();
  });

  it("dit qu'aucun document n'est consultable", async () => {
    renderAt("/dossiers/personne/INCONNU");
    expect(await screen.findByText("Aucun document")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Déposer pour ce titulaire" })).toBeInTheDocument();
  });

  it("affiche l'erreur du BFF avec sa référence", async () => {
    server.use(
      http.get("/api/documents", () =>
        HttpResponse.json(
          { title: "Indisponible", status: 502, correlationId: "c-9" },
          { status: 502 },
        ),
      ),
    );
    renderAt("/dossiers/client/CLI-42");
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("c-9");
    });
  });

  it("refuse une adresse qui ne désigne aucune partie", async () => {
    renderAt("/dossiers/inconnu/X");
    expect(await screen.findByText("Dossier introuvable")).toBeInTheDocument();
  });
});
