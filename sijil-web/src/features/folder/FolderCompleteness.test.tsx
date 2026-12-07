import { screen, within } from "@testing-library/react";
import { renderAt, seriousViolations } from "@/test/render";

describe("Complétude d'un dossier", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("évalue le dossier dès l'ouverture avec le jeu publié, sans violation axe", async () => {
    const { container } = renderAt("/dossiers/client/CLI-42/completude");

    const panel = await screen.findByRole("region", { name: "Complétude du dossier" });
    expect(await within(panel).findByText(/Dossier (complet|incomplet)/)).toBeVisible();
    expect(within(panel).getByRole("combobox", { name: "Jeu d'exigences" })).toHaveValue(
      "HOME_LOAN_INDIVIDUAL",
    );
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("ne double pas l'onglet Complétude d'un bouton dans l'en-tête du dossier", async () => {
    renderAt("/dossiers/client/CLI-42");
    await screen.findByRole("region", { name: "Pièces du dossier" });
    expect(screen.queryByRole("link", { name: "Vérifier la complétude" })).not.toBeInTheDocument();
  });
});
