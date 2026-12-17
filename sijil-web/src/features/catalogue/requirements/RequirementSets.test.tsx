import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { REVIEWER, SESSION } from "@/mocks/catalogue-data";
import { renderAt, seriousViolations } from "@/test/render";
import { stub } from "@/test/setup";

async function fillFirstRequirement(user: ReturnType<typeof userEvent.setup>) {
  const card = screen.getByRole("region", { name: "Exigence 1" });
  await user.type(within(card).getByLabelText("Libellé"), "Pièce d'identité");
  const filled = screen.getByRole("region", { name: "Pièce d'identité" });
  await user.selectOptions(within(filled).getByLabelText(/Types de document acceptés/), "CIN");
}

describe("Exigences documentaires (L7-04)", () => {
  it("liste les jeux avec leur statut, sans violation axe", async () => {
    const { container } = renderAt("/catalogue/exigences");

    const table = await screen.findByRole("table");
    expect(within(table).getByRole("link", { name: "HOME_LOAN_INDIVIDUAL" })).toHaveAttribute(
      "href",
      "/catalogue/exigences/HOME_LOAN_INDIVIDUAL/versions/1",
    );
    expect(within(table).getByText("Publié")).toBeVisible();
    expect(within(table).getByText("Brouillon")).toBeVisible();
    expect(screen.getByRole("link", { name: "Nouveau jeu d'exigences" })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("crée un brouillon et ouvre son éditeur", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/catalogue/exigences/nouveau");
    await user.type(await screen.findByLabelText(/Code du jeu/), "car_loan");
    await user.type(screen.getByLabelText(/Libellé du jeu/), "Prêt automobile");
    await fillFirstRequirement(user);
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    expect(await screen.findByText("Jeu CAR_LOAN, version 1")).toBeVisible();
    expect(router.state.location.pathname).toBe("/catalogue/exigences/CAR_LOAN/versions/1");
  });

  it("laisse « Enregistrer » actif et dit ce qui manque", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/exigences/nouveau");
    const save = await screen.findByRole("button", { name: "Enregistrer le brouillon" });
    expect(save).toBeEnabled();
    await user.click(save);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Code du jeu");
    expect(alert).toHaveTextContent("Libellé du jeu");
    expect(screen.getByLabelText(/Code du jeu/)).toHaveFocus();
  });

  it("place le simulateur à côté du formulaire", async () => {
    renderAt("/catalogue/exigences/nouveau");
    const simulator = await screen.findByRole("region", { name: "Simulateur" });
    expect(simulator.closest("[data-editor-layout]")).not.toBeNull();
  });

  it("décrit les exigences dans un formulaire et signale ce qui manque", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/exigences/nouveau");
    await user.type(await screen.findByLabelText(/Code du jeu/), "car_loan");
    await user.click(screen.getByRole("button", { name: "Ajouter une exigence" }));
    const card = screen.getByRole("region", { name: "Exigence 2" });
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    expect(screen.getByLabelText(/Libellé du jeu/)).toHaveAccessibleDescription(
      expect.stringContaining("Au moins 3 caractères"),
    );
    expect(within(card).getByText("Choisissez au moins un type")).toBeVisible();

    await user.type(screen.getByLabelText(/Libellé du jeu/), "Prêt automobile");
    await user.type(within(card).getByLabelText("Libellé"), "Relevé d'identité bancaire");
    const filled = screen.getByRole("region", { name: "Relevé d'identité bancaire" });
    expect(within(filled).getByLabelText(/Identifiant/)).toHaveValue("releve-d-identite-bancaire");
    await user.selectOptions(within(filled).getByLabelText(/Types de document acceptés/), "RIB");
    await user.selectOptions(within(filled).getByLabelText("Fraîcheur"), "PERIOD");
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    await fillFirstRequirement(user);
    await user.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));

    await screen.findByText("Jeu CAR_LOAN, version 1");
    const saved = stub.requirementSets.find((r) => r.code === "CAR_LOAN")?.definition;
    expect(saved?.requirements[0]).toMatchObject({ label: "Pièce d'identité", anyOf: ["CIN"] });
    expect(saved).toMatchObject({
      label: "Prêt automobile",
      requirements: [
        expect.anything(),
        {
          id: "releve-d-identite-bancaire",
          label: "Relevé d'identité bancaire",
          anyOf: ["RIB"],
          freshness: "P3M",
        },
      ],
    });
  });

  it("ne laisse pas publier son propre brouillon, mais un autre réviseur le publie", async () => {
    const user = userEvent.setup();
    stub.session = { ...REVIEWER, user: "contributeur.demo" };
    const first = renderAt("/catalogue/exigences/EER_OPENING/versions/1");
    await user.click(await screen.findByRole("button", { name: "Publier" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Publier la version" }),
    );
    expect(await screen.findByText(/n'en est pas rédacteur/)).toBeVisible();
    first.unmount();

    stub.session = REVIEWER;
    renderAt("/catalogue/exigences/EER_OPENING/versions/1");
    await user.click(await screen.findByRole("button", { name: "Publier" }));
    const confirmation = screen.getByRole("alertdialog", {
      name: "Publier la version 1 du jeu EER_OPENING ?",
    });
    expect(confirmation).toHaveTextContent("Une version publiée ne se modifie plus");
    await user.click(within(confirmation).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByText("Publié")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Publier" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Publier la version" }),
    );
    expect(await screen.findByText("Publié")).toBeVisible();
  });

  it("ne publie pas un brouillon dont des modifications ne sont pas enregistrées", async () => {
    const user = userEvent.setup();
    stub.session = { ...SESSION, roles: [...SESSION.roles, "catalogue-reviewer"] };
    renderAt("/catalogue/exigences/EER_OPENING/versions/1");

    const publish = await screen.findByRole("button", { name: "Publier" });
    expect(publish).toBeEnabled();
    await user.type(screen.getByLabelText(/Libellé du jeu/), " modifié");

    expect(publish).toBeDisabled();
    expect(screen.getByText(/Enregistrez le brouillon avant de publier/)).toBeVisible();
  });

  it("simule la définition affichée pour un dossier de test", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/exigences/HOME_LOAN_INDIVIDUAL/versions/1");
    expect(await screen.findByLabelText(/Libellé du jeu/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Ajouter une exigence" })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Identifiant de la partie 1/), "P0099999");
    await user.click(screen.getByRole("button", { name: "Simuler" }));

    expect(await screen.findByText(/\(simulation\)/)).toBeVisible();
    expect(screen.getByRole("list", { name: "Pièces à demander" })).toHaveTextContent(
      "Carte d'identité nationale ou PASSPORT",
    );
  });
});
