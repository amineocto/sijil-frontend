import { expect, test } from "@playwright/test";
import { pageAs, signIn } from "./profiles";
import { expectSoundScreen, watchProblems } from "./screen";

const TYPE = "TRADE_REGISTER_EXTRACT";
const SET = "E2E_PILE";

test("quatre yeux : le contributeur soumet une nouvelle version, le réviseur la publie", async ({
  browser,
}) => {
  const stamp = `Essai de bout en bout du ${new Date().toISOString()}`;
  const author = await pageAs(browser, "contributeur");
  const authorProblems = watchProblems(author);
  await author.goto(`/catalogue/types/${TYPE}`);
  const newVersion = author.getByRole("button", { name: "Nouvelle version" });
  const editDraft = author.getByRole("link", { name: "Modifier le brouillon" });
  await expect(newVersion.or(editDraft)).toBeVisible();
  await ((await newVersion.isVisible()) ? newVersion : editDraft).click();
  await expect(author).toHaveURL(new RegExp(`/catalogue/types/${TYPE}/brouillon$`));
  await author.getByRole("textbox", { name: "Description" }).fill(stamp);
  await author.getByRole("button", { name: "Enregistrer" }).click();
  await expect(author.getByRole("status")).toContainText("Brouillon enregistré");
  await author.goto(`/catalogue/types/${TYPE}/soumission`);
  await author.getByRole("button", { name: "Lancer les contrôles et soumettre" }).click();
  await expect(author.getByRole("status")).toContainText("En revue");
  await expectSoundScreen(author, authorProblems);
  await author.context().close();

  const reviewer = await pageAs(browser, "reviseur");
  const reviewerProblems = watchProblems(reviewer);
  await reviewer.goto("/catalogue/revues");
  const entry = reviewer.getByRole("link", { name: new RegExp(`^${TYPE} v\\d+$`) });
  const version = /v(\d+)$/.exec((await entry.textContent()) ?? "")?.[1] ?? "";
  await entry.click();
  await expect(reviewer.getByRole("table", { name: "Champs modifiés" })).toContainText(stamp);
  await reviewer.getByRole("radio", { name: "Approuver et publier" }).check();
  await reviewer.getByRole("button", { name: "Approuver et publier" }).click();
  await reviewer
    .getByRole("alertdialog")
    .getByRole("button", { name: "Publier la version" })
    .click();
  await expect(reviewer.getByRole("status")).toContainText("Publié");
  await expectSoundScreen(reviewer, reviewerProblems);

  await reviewer.goto(`/catalogue/types/${TYPE}`);
  const latest = reviewer.getByRole("row").nth(1);
  await expect(latest).toContainText(`v${version}`);
  await expect(latest).toContainText("Publié");
  await reviewer.context().close();
});

test("quatre yeux : le contributeur enregistre un jeu d'exigences, le réviseur le publie", async ({
  browser,
}) => {
  const label = `Essai de bout en bout du ${new Date().toISOString()}`;
  const author = await pageAs(browser, "contributeur");
  const authorProblems = watchProblems(author);
  const sets = (await (await author.request.get("/api/requirement-sets")).json()) as {
    code: string;
    version: number;
    status: string;
  }[];
  const draft = sets.find((set) => set.code === SET && set.status === "DRAFT");
  if (draft) {
    await author.goto(`/catalogue/exigences/${SET}/versions/${String(draft.version)}`);
  } else {
    await author.goto("/catalogue/exigences/nouveau");
    await author.getByRole("textbox", { name: "Code du jeu" }).fill(SET);
  }
  await author.getByRole("textbox", { name: "Libellé du jeu" }).fill(label);
  await author.getByRole("button", { name: "Enregistrer le brouillon" }).click();
  await expect(author).toHaveURL(new RegExp(`/catalogue/exigences/${SET}/versions/\\d+$`));
  await expect(author.getByRole("heading", { level: 1 })).toContainText(`Jeu ${SET}`);
  await expectSoundScreen(author, authorProblems);
  const saved = new URL(author.url()).pathname;
  await author.context().close();

  const reviewer = await pageAs(browser, "reviseur");
  const reviewerProblems = watchProblems(reviewer);
  await reviewer.goto(saved);
  await expect(reviewer.getByRole("textbox", { name: "Libellé du jeu" })).toHaveValue(label);
  await reviewer.getByRole("button", { name: "Publier", exact: true }).click();
  await reviewer
    .getByRole("alertdialog")
    .getByRole("button", { name: "Publier la version" })
    .click();
  await expect(reviewer.getByRole("main")).toContainText("Publié");
  await expectSoundScreen(reviewer, reviewerProblems);
  await reviewer.context().close();

  const reader = await pageAs(browser, "lecteur");
  const readerProblems = watchProblems(reader);
  await reader.goto(saved);
  await expect(reader.getByRole("textbox", { name: "Libellé du jeu" })).toHaveValue(label);
  await expectSoundScreen(reader, readerProblems);
  await reader.context().close();
});

test("se déconnecter ferme la session : l'écran suivant redemande la connexion", async ({
  page,
}) => {
  await signIn(page, "lecteur");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(async () => {
    await page.goto("/");
    await expect(page.locator("#kc-login")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
});
