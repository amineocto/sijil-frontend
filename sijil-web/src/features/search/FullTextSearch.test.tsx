import { screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Schemas } from "@/shared/api";
import { renderAt, seriousViolations } from "@/test/render";
import { server } from "@/test/setup";
import { narrowScreen } from "@/test/screen";

function item(n: number): Schemas["SearchDocument"] {
  const type = { code: "CIN", label: `CIN ${String(n)}` };
  const deprecatedStatusStillRelayed = { status: "VALID" as const };
  return {
    ...deprecatedStatusStillRelayed,
    id: `v360-${String(n)}`,
    type,
    documentType: type,
    title: type.label,
    level: "CUSTOMER",
    parties: [],
    createdAt: "2026-11-20T08:00:00Z",
    sensitivity: "SENSITIVE",
    content: { mediaType: "application/pdf" },
    source: { system: "SIJIL", sijilId: `doc-${String(n)}` },
    version: 1,
    links: { content: `/api/documents/doc-${String(n)}/preview` },
  };
}

async function searchFromHeader(user: UserEvent, text: string) {
  const header = await screen.findByRole("search", { name: "Rechercher dans Sijil" });
  const field = within(header).getByRole("searchbox");
  await user.clear(field);
  await user.type(field, `${text}{Enter}`);
}

describe("Recherche globale", () => {
  it("présente les résultats en fiches sur un écran étroit, avec les mêmes informations", async () => {
    const restore = narrowScreen(375);
    onTestFinished(restore);
    renderAt("/");
    await searchFromHeader(userEvent.setup(), "carte");
    const list = await screen.findByRole("list", { name: "Documents trouvés en plein texte" });
    const cards = within(list).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Sensible");
    expect(
      within(cards[0] as HTMLElement).getByRole("link", { name: "Client CLI-42" }),
    ).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("cherche un texte dans tous les documents lisibles, sans partie, et mène au document et à son dossier", async () => {
    const query = new URLSearchParams();
    server.use(
      http.get("/api/search", ({ request }) => {
        new URL(request.url).searchParams.forEach((value, key) => {
          query.set(key, value);
        });
        return undefined;
      }),
    );
    const { container } = renderAt("/");
    const user = userEvent.setup();
    await searchFromHeader(user, "carte");

    const table = await screen.findByRole("table", { name: "Documents trouvés en plein texte" });
    expect(
      table.querySelector('a[href="/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11"]'),
    ).not.toBeNull();
    expect(table.querySelector('[data-type-icon="CIN"]')).not.toBeNull();
    expect(table.querySelector("img")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Client CLI-42" })[0]).toHaveAttribute(
      "href",
      "/dossiers/client/CLI-42",
    );
    expect(screen.getByRole("heading", { name: "2 documents pour « carte »" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Texte cherché/ })).not.toBeInTheDocument();
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Type à vérifier");
    expect(rows[0]).toHaveTextContent("Sensible");
    expect(rows[0]).toHaveTextContent("Version 1");
    expect(rows[1]).toHaveTextContent("Valide");
    expect(query.get("q")).toBe("carte");
    expect(query.has("partyType")).toBe(false);
    expect(query.has("partyId")).toBe(false);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("dit qu'aucun document ne contient le texte, et rend l'erreur de la façade", async () => {
    renderAt("/");
    const user = userEvent.setup();
    await searchFromHeader(user, "introuvable");
    expect(await screen.findByText("Aucun document")).toBeInTheDocument();

    server.use(
      http.get("/api/search", () =>
        HttpResponse.json(
          { title: "Indisponible", status: 503, correlationId: "c-7" },
          { status: 503 },
        ),
      ),
    );
    await searchFromHeader(user, "autre texte");
    expect(await screen.findByRole("alert")).toHaveTextContent("c-7");
  });

  it("mène directement au dossier quand le texte cherché est l'identifiant d'une partie", async () => {
    renderAt("/catalogue");
    const user = userEvent.setup();
    await searchFromHeader(user, "CLI-42");
    const shortcut = await screen.findByRole("link", { name: "Ouvrir le dossier Client CLI-42" });
    expect(shortcut).toHaveAttribute("href", "/dossiers/client/CLI-42");
    const header = screen.getByRole("search", { name: "Rechercher dans Sijil" });
    expect(within(header).getByRole("searchbox")).toHaveValue("CLI-42");
  });

  it("invite à chercher depuis l'en-tête quand rien n'est encore cherché", async () => {
    renderAt("/recherche/plein-texte");
    expect(
      await screen.findByText(/Saisissez un client, un compte, un numéro de pièce ou un texte/),
    ).toBeInTheDocument();
  });

  it("charge la page suivante avec le curseur rendu par la façade", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get("/api/search", ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        return cursor === null
          ? HttpResponse.json({
              items: [item(1)],
              page: { size: 20, hasMore: true, nextCursor: "page-2" },
            })
          : HttpResponse.json({ items: [item(2)], page: { size: 20, hasMore: false } });
      }),
    );
    renderAt("/");
    const user = userEvent.setup();
    await searchFromHeader(user, "carte");
    expect(await screen.findByRole("link", { name: "CIN 1" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Charger plus" }));

    expect(await screen.findByRole("link", { name: "CIN 2" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CIN 1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "page-2"]);
  });

  it("garde la première page quand la suivante échoue, et propose de réessayer", async () => {
    let failNext = true;
    server.use(
      http.get("/api/search", ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        if (cursor === null) {
          return HttpResponse.json({
            items: [item(1)],
            page: { size: 20, hasMore: true, nextCursor: "page-2" },
          });
        }
        if (failNext) {
          failNext = false;
          return HttpResponse.json(
            { title: "Indisponible", status: 503, correlationId: "c-9" },
            { status: 503 },
          );
        }
        return HttpResponse.json({ items: [item(2)], page: { size: 20, hasMore: false } });
      }),
    );
    renderAt("/");
    const user = userEvent.setup();
    await searchFromHeader(user, "carte");
    await user.click(await screen.findByRole("button", { name: "Charger plus" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Suite de la liste indisponible");
    expect(screen.getByRole("link", { name: "CIN 1" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("link", { name: "CIN 2" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CIN 1" })).toBeInTheDocument();
  });
});
