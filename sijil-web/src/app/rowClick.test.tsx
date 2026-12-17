import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DOMAIN_ADMIN, REVIEWER, SESSION } from "@/mocks/catalogue-data";
import { READER } from "@/mocks/data";
import { renderAt } from "@/test/render";
import { stub } from "@/test/setup";

function clickBesideTheName(element: HTMLElement) {
  const row = element.closest("tr");
  if (!row) throw new Error("ligne absente");
  const other = row.cells.item(1);
  if (!other) throw new Error("deuxième cellule absente");
  fireEvent.click(other);
}

async function firstLink(table: string | RegExp): Promise<HTMLAnchorElement> {
  const found = await screen.findByRole("table", { name: table });
  const link = within(found).getAllByRole("link")[0];
  if (!(link instanceof HTMLAnchorElement)) throw new Error("lien absent");
  return link;
}

describe("Lignes cliquables sur toute leur largeur", () => {
  it("catalogue des types : ouvre le type", async () => {
    const { router } = renderAt("/catalogue");
    const link = await firstLink(/types? affichés?$/);
    clickBesideTheName(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(link.getAttribute("href"));
    });
  });

  it("file de revue : ouvre la version à revoir", async () => {
    stub.session = REVIEWER;
    const { router } = renderAt("/catalogue/revues");
    const link = await firstLink("Versions en revue, par code de type");
    clickBesideTheName(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(link.getAttribute("href"));
    });
  });

  it("exigences : ouvre le jeu depuis son libellé ou son parcours", async () => {
    const { router } = renderAt("/catalogue/exigences");
    const link = await firstLink("Dernière version de chaque jeu");
    clickBesideTheName(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(link.getAttribute("href"));
    });
  });

  it("dictionnaire : ouvre le terme", async () => {
    stub.session = SESSION;
    renderAt("/catalogue/dictionnaire");
    clickBesideTheName(await screen.findByRole("button", { name: /cinNumber, consulter$/ }));
    expect(await screen.findByRole("form", { name: "Terme cinNumber" })).toBeVisible();
  });

  it("partage 360 : ouvre la décision du type", async () => {
    stub.session = DOMAIN_ADMIN;
    renderAt("/catalogue/partage");
    clickBesideTheName(
      await screen.findByRole("switch", { name: "Partage de Relevé d'identité bancaire" }),
    );
    expect(
      screen.getByRole("form", { name: "Décision de partage pour Relevé d'identité bancaire" }),
    ).toBeVisible();
  });

  it("dossier : ouvre la fiche de la pièce", async () => {
    stub.session = READER;
    renderAt("/dossiers/client/CLI-42");
    const table = await screen.findByRole("table", { name: "Pièces" });
    clickBesideTheName(within(table).getAllByRole("button")[0] ?? table);
    expect(await screen.findByRole("dialog", { name: /^Fiche : / })).toBeVisible();
  });

  it("documents supprimés : ouvre la restauration", async () => {
    stub.deleted = ["2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11"];
    renderAt("/dossiers/client/CLI-42/supprimes");
    const table = await screen.findByRole("table", { name: "Documents supprimés" });
    clickBesideTheName(within(table).getAllByRole("button", { name: "Restaurer" })[0] ?? table);
    expect(await screen.findByRole("form", { name: "Restaurer le document" })).toBeVisible();
  });

  it("recherche plein texte : ouvre le document", async () => {
    const { router } = renderAt("/");
    const user = userEvent.setup();
    const header = await screen.findByRole("search", { name: "Rechercher dans Sijil" });
    await user.type(within(header).getByRole("searchbox"), "carte{Enter}");
    const link = await firstLink("Documents trouvés en plein texte");
    clickBesideTheName(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(link.getAttribute("href"));
    });
  });
});
