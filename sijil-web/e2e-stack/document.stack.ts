import { expect, test, type Browser } from "@playwright/test";
import { pageAs, sessionFile } from "./profiles";
import { expectSoundScreen, watchProblems } from "./screen";

const HOLDER = "15243";

function cardNumber(): string {
  return `ZE${String(Date.now()).slice(-6)}`;
}

async function identityCardPdf(browser: Browser, number: string): Promise<Buffer> {
  const page = await browser.newPage();
  await page.setContent(
    `<main style="font: 18px Helvetica"><h1>ROYAUME DU MAROC</h1><h2>CARTE NATIONALE D IDENTITE</h2>` +
      `<p>Numero : ${number}</p><p>Nom : EXEMPLE FICTIF</p><p>Valable jusqu au : 20/05/2031</p>` +
      `<p>Document fictif des essais de bout en bout.</p></main>`,
  );
  const pdf = await page.pdf({ format: "A5" });
  await page.close();
  return pdf;
}

test.describe.serial("un document sur la pile réelle", () => {
  const number = cardNumber();
  let documentPath = "";

  test.describe("dépôt par le contributeur", () => {
    test.use({ storageState: sessionFile("contributeur") });

    test("le dépôt passe la quarantaine (antivirus, format, contenu) et devient un document", async ({
      page,
      browser,
    }) => {
      const pdf = await identityCardPdf(browser, number);
      const problems = watchProblems(page);
      await page.goto("/depot");
      await page.getByRole("combobox", { name: "Type de document" }).selectOption("CIN");
      await page.getByRole("textbox", { name: /Numéro/ }).fill(number);
      const expiry = page.locator("form[aria-label='Dépôt'] input[type='date']").first();
      if ((await expiry.count()) > 0) await expiry.fill("2031-05-20");
      await page.getByRole("textbox", { name: /Identifiant du titulaire/ }).fill(HOLDER);
      await page.locator('input[type="file"]').setInputFiles({
        name: `cin-${number}.pdf`,
        mimeType: "application/pdf",
        buffer: pdf,
      });
      await page.getByRole("button", { name: "Déposer" }).click();
      await page.getByRole("link", { name: "Ouvrir le document" }).click({ timeout: 90_000 });
      await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
      documentPath = new URL(page.url()).pathname;
      await expect(page.getByRole("table", { name: "Métadonnées" })).toContainText(number);
      await expect(page.getByTitle("Aperçu du document CIN")).toBeVisible();
      await expectSoundScreen(page, problems);
    });

    test("le document est dans le dossier de son titulaire et s'ouvre en volet", async ({
      page,
    }) => {
      const id = documentPath.split("/").pop() ?? "";
      const problems = watchProblems(page);
      await page.goto(`/dossiers/client/${HOLDER}?document=${id}`);
      await expect(page.getByRole("dialog")).toContainText(number);
      await expectSoundScreen(page, problems);
    });

    test("la recherche plein texte retrouve le document par son contenu", async ({ page }) => {
      await page.goto("/recherche/plein-texte");
      const form = page.getByRole("form", { name: "Recherche plein texte" });
      await form.getByRole("textbox", { name: /Texte cherché/ }).fill(number);
      await form.getByRole("textbox", { name: /Identifiant de la partie/ }).fill(HOLDER);
      const results = page.getByRole("table", { name: "Documents trouvés en plein texte" });
      await expect(async () => {
        await form.getByRole("button", { name: "Chercher" }).click();
        await expect(results).toContainText("Carte", { timeout: 3_000 });
      }).toPass({ timeout: 90_000 });
    });
  });

  test("un lecteur d'un autre parcours justifie son accès avant de lire le document", async ({
    browser,
  }) => {
    const page = await pageAs(browser, "lecteur");
    const problems = watchProblems(page);
    await page.goto(documentPath);
    const reason = page.getByRole("form", { name: "Motif d'accès" });
    await reason.getByRole("textbox", { name: /Finalité/ }).fill("Essai de bout en bout");
    await reason.getByRole("button", { name: "Consulter avec ce motif" }).click();
    await expect(page.getByRole("table", { name: "Métadonnées" })).toContainText(number);
    await expectSoundScreen(page, problems);
    await page.context().close();
  });
});
