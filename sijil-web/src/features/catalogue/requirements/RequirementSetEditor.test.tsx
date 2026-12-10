import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { REVIEWER, SESSION } from "@/mocks/catalogue-data";
import { renderAt } from "@/test/render";
import { stub } from "@/test/setup";

describe("Éditeur d'un jeu d'exigences", () => {
  it("part d'un modèle vide, sans type de document imposé", async () => {
    renderAt("/catalogue/exigences/nouveau");
    expect(await screen.findByLabelText(/Libellé du jeu/)).toHaveValue("");
    const card = screen.getByRole("region", { name: "Exigence 1" });
    expect(within(card).getByLabelText("Libellé")).toHaveValue("");
    expect(screen.queryByText(/PASSPORT/)).not.toBeInTheDocument();
  });

  it("confirme l'enregistrement du brouillon", async () => {
    const user = userEvent.setup();
    stub.session = { ...SESSION, roles: [...SESSION.roles, "catalogue-reviewer"] };
    renderAt("/catalogue/exigences/EER_OPENING/versions/1");
    await user.type(await screen.findByLabelText(/Libellé du jeu/), " modifié");
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré.");
  });

  it("confirme la publication", async () => {
    const user = userEvent.setup();
    stub.session = REVIEWER;
    renderAt("/catalogue/exigences/EER_OPENING/versions/1");
    await user.click(await screen.findByRole("button", { name: "Publier" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Publier la version" }),
    );

    expect(await screen.findByText("Version publiée.")).toBeVisible();
  });

  it("ouvre une nouvelle version d'un jeu publié, avec le même code et la même définition", async () => {
    const user = userEvent.setup();
    stub.session = { ...SESSION, domains: ["home-loan"] };
    const published = stub.requirementSets.find((s) => s.code === "HOME_LOAN_INDIVIDUAL");
    const { router } = renderAt("/catalogue/exigences/HOME_LOAN_INDIVIDUAL/versions/1");
    await user.click(await screen.findByRole("button", { name: "Nouvelle version" }));

    expect(await screen.findByText("Nouvelle version du jeu HOME_LOAN_INDIVIDUAL")).toBeVisible();
    expect(screen.getByLabelText(/Libellé du jeu/)).toHaveValue(published?.definition.label);
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    await screen.findByText("Jeu HOME_LOAN_INDIVIDUAL, version 2");
    const second = stub.requirementSets.find(
      (s) => s.code === "HOME_LOAN_INDIVIDUAL" && s.version === 2,
    );
    expect(second?.definition).toEqual(published?.definition);
    expect(router.state.location.pathname).toBe(
      "/catalogue/exigences/HOME_LOAN_INDIVIDUAL/versions/2",
    );
  });
});
