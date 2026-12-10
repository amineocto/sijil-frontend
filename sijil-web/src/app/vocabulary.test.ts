import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(process.cwd(), "src");
const NOT_SHOWN = new Set(["api", "mocks", "test"]);
const INTERNAL_JARGON =
  /ADR \d+|\blot \d|atelier FileNet|quarantaine|empreinte|sha256 \{|clé=valeur|JSON invalide|mode avancé/i;

function screenSources(dir: string = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (NOT_SHOWN.has(name)) return [];
    if (statSync(path).isDirectory()) return screenSources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("Vocabulaire montré aux utilisateurs", () => {
  it("ne cite ni référence interne du projet ni terme technique du contrôle", () => {
    const offenders = screenSources()
      .filter((path) => INTERNAL_JARGON.test(readFileSync(path, "utf8")))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });
});
