import { readFileSync } from "node:fs";
import { ESLint } from "eslint";

const SEARCH_PAGE = "src/features/search/SearchPage.tsx";

async function restrictedImportsIn(extraImport: string) {
  const code = `${extraImport}\n${readFileSync(SEARCH_PAGE, "utf8")}`;
  const [result] = await new ESLint({ cwd: process.cwd() }).lintText(code, {
    filePath: SEARCH_PAGE,
  });
  return (result?.messages ?? []).filter((m) => m.ruleId === "no-restricted-imports");
}

describe("Frontières entre fonctionnalités", () => {
  it("refuse qu'une fonctionnalité importe une autre fonctionnalité", async () => {
    const refused = await restrictedImportsIn(
      'import { FolderPage } from "@/features/folder/FolderPage";',
    );
    expect(refused).toHaveLength(1);
  }, 60_000);

  it("laisse passer shared et la fonctionnalité elle-même", async () => {
    const refused = await restrictedImportsIn(
      'import { GlobalSearch } from "@/features/search/GlobalSearch";',
    );
    expect(refused).toEqual([]);
  }, 60_000);
});
