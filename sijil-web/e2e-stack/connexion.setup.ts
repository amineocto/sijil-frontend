import { test as setup } from "@playwright/test";
import { PROFILE_NAMES, sessionFile, signIn } from "./profiles";

for (const profile of PROFILE_NAMES) {
  setup(`connexion de ${profile} par Keycloak`, async ({ page }) => {
    await signIn(page, profile);
    await page.context().storageState({ path: sessionFile(profile) });
  });
}
