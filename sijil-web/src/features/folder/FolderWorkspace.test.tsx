import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt, seriousViolations } from "@/test/render";
import { server } from "@/test/setup";

const TO_VERIFY = "2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";
const VALID = "7b0e9f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const narrowMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia");

function wideScreen() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: query === "(min-width: 1280px)",
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

async function firstRow(): Promise<HTMLElement> {
  const pieces = await screen.findByRole("region", { name: "Pièces du dossier" });
  const lines = await waitFor(() => {
    const table = within(pieces).queryByRole("table", { name: "Pièces" });
    if (table) return within(table).getAllByRole("row").slice(1);
    return [...within(pieces).getByRole("list", { name: "Pièces" }).children] as HTMLElement[];
  });
  const [first] = lines;
  if (!first) throw new Error("aucune pièce listée");
  return first;
}

describe("Dossier client en trois colonnes", () => {
  beforeEach(() => {
    localStorage.clear();
    wideScreen();
  });
  afterEach(() => {
    if (narrowMatchMedia) Object.defineProperty(window, "matchMedia", narrowMatchMedia);
  });

  it("montre la complétude, la liste et l'invitation à choisir une pièce, sans onglet Complétude", async () => {
    const { container } = renderAt("/dossiers/client/CLI-42");

    expect(await screen.findByRole("region", { name: "Complétude du dossier" })).toBeVisible();
    expect(await screen.findByRole("region", { name: "Pièces du dossier" })).toBeVisible();
    expect(screen.getByText("Choisissez une pièce pour l'afficher")).toBeVisible();
    const tabs = screen.getByRole("navigation", { name: "Rubriques du dossier" });
    expect(within(tabs).queryByRole("link", { name: "Complétude" })).not.toBeInTheDocument();
    expect(await within(tabs).findByRole("link", { name: "Supprimés" })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("ouvre la pièce cliquée à droite, garde la liste et marque la ligne", async () => {
    const { router } = renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const first = await firstRow();

    await user.click(within(first).getByRole("button", { name: "Carte d'identité nationale" }));

    const opened = await screen.findByRole("region", { name: "Pièce ouverte" });
    expect(within(opened).getByRole("link", { name: "Plein écran" })).toHaveAttribute(
      "href",
      `/documents/${TO_VERIFY}`,
    );
    expect(router.state.location.search).toBe(`?document=${TO_VERIFY}`);
    expect(first).toHaveAttribute("aria-current", "true");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("passe d'une pièce à l'autre par les boutons et les flèches, et ferme par Échap", async () => {
    const { router } = renderAt(`/dossiers/client/CLI-42?document=${TO_VERIFY}`);
    const user = userEvent.setup();
    const opened = await screen.findByRole("region", { name: "Pièce ouverte" });

    await user.click(await within(opened).findByRole("button", { name: "Suivante" }));
    expect(router.state.location.search).toBe(`?document=${VALID}`);
    await user.click(within(opened).getByRole("button", { name: "Précédente" }));
    expect(router.state.location.search).toBe(`?document=${TO_VERIFY}`);
    await user.keyboard("{ArrowDown}");
    expect(router.state.location.search).toBe(`?document=${VALID}`);
    await user.keyboard("{ArrowUp}");
    expect(router.state.location.search).toBe(`?document=${TO_VERIFY}`);

    await user.click(screen.getByRole("searchbox", { name: "Rechercher une pièce" }));
    await user.keyboard("{ArrowDown}");
    expect(router.state.location.search).toBe(`?document=${TO_VERIFY}`);

    await user.click(document.body);
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(router.state.location.search).toBe("");
    });
  });

  it("laisse les flèches et Échap faire défiler la page quand aucune pièce n'est ouverte", async () => {
    renderAt("/dossiers/client/CLI-42");
    await firstRow();

    expect(fireEvent.keyDown(document.body, { key: "ArrowDown" })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: "ArrowUp" })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
  });

  it("laisse la flèche du bas faire défiler la page sur la dernière pièce", async () => {
    renderAt(`/dossiers/client/CLI-42?document=${VALID}`);
    const opened = await screen.findByRole("region", { name: "Pièce ouverte" });
    await within(opened).findByRole("button", { name: "Précédente" });

    expect(fireEvent.keyDown(document.body, { key: "ArrowDown" })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: "ArrowUp" })).toBe(false);
  });

  it("ferme la pièce par son bouton", async () => {
    const { router } = renderAt(`/dossiers/client/CLI-42?document=${VALID}`);
    const user = userEvent.setup();
    const opened = await screen.findByRole("region", { name: "Pièce ouverte" });

    await user.click(within(opened).getByRole("button", { name: "Fermer" }));
    expect(router.state.location.search).toBe("");
  });

  it("ouvre depuis la complétude une pièce absente de la liste, sans précédente ni suivante", async () => {
    const elsewhere = "00000000-0000-4000-8000-000000000001";
    server.use(
      http.post("/api/completeness-evaluations", () =>
        HttpResponse.json({
          requirementSet: "HOME_LOAN_INDIVIDUAL",
          version: 1,
          evaluationDate: "2026-11-22",
          complete: false,
          partial: false,
          hiddenByAccessPolicy: 0,
          requirements: [
            {
              id: "identite",
              label: "Pièce d'identité",
              anyOf: ["CIN"],
              reusable: true,
              parties: [
                {
                  party: { kind: "CUSTOMER", id: "CLI-42", role: "HOLDER" },
                  state: "EXPIRED",
                  required: 1,
                  candidates: [],
                  excluded: [
                    {
                      candidate: {
                        id: "opaque-9",
                        type: "CIN",
                        source: "SIJIL",
                        status: "EXPIRED",
                        createdAt: "2020-01-01T00:00:00Z",
                        expiresAt: "2025-01-01",
                        sijilId: elsewhere,
                      },
                      reason: "EXPIRED",
                    },
                  ],
                },
              ],
            },
          ],
          toRequest: [],
        }),
      ),
    );
    const { router } = renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const completeness = await screen.findByRole("region", { name: "Complétude du dossier" });

    await user.click(
      await within(completeness).findByRole("button", { name: /Carte d'identité|CIN/ }),
    );

    const opened = await screen.findByRole("region", { name: "Pièce ouverte" });
    expect(router.state.location.search).toBe(`?document=${elsewhere}`);
    expect(within(opened).queryByRole("button", { name: "Suivante" })).not.toBeInTheDocument();
    expect(within(opened).queryByRole("button", { name: "Précédente" })).not.toBeInTheDocument();
  });

  it("nomme le conflit de type dans la liste", async () => {
    renderAt("/dossiers/client/CLI-42");
    const first = await firstRow();
    expect(within(first).getByText(/^.+ ou Carte d'identité nationale \?$/)).toBeVisible();
  });
});

describe("Dossier client sur un écran étroit", () => {
  it("met la complétude repliable au-dessus de la liste et garde le volet", async () => {
    renderAt("/dossiers/client/CLI-42");
    const user = userEvent.setup();
    const summary = await screen.findByText("Complétude du dossier", { selector: "summary" });
    expect(summary).toBeVisible();
    const first = await firstRow();

    await user.click(within(first).getByRole("button", { name: "Carte d'identité nationale" }));
    expect(await screen.findByRole("dialog", { name: /^Fiche : / })).toBeVisible();
  });

  it("mène l'ancienne adresse de la complétude au dossier", async () => {
    const { router } = renderAt("/dossiers/client/CLI-42/completude");
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dossiers/client/CLI-42");
    });
  });
});
