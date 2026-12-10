import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTROL } from "@/shared/ui/Field";

const SRC = join(process.cwd(), "src");
const SHARED_UI = join(SRC, "shared", "ui");

function sourcesOutsideSharedUi(dir: string = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path === SHARED_UI || name === "api") return [];
    if (statSync(path).isDirectory()) return sourcesOutsideSharedUi(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function offenders(pattern: RegExp): string[] {
  return sourcesOutsideSharedUi()
    .filter((path) => pattern.test(readFileSync(path, "utf8")))
    .map((path) => relative(SRC, path));
}

function palette(name: string): string {
  const css = readFileSync(join(SRC, "app", "app.css"), "utf8");
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`teinte absente : ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastOnWhite(hex: string): number {
  return 1.05 / (luminance(hex) + 0.05);
}

describe("Charte appliquée par shared/ui", () => {
  it("l'anneau de focus n'est écrit qu'une fois, dans shared/ui", () => {
    expect(offenders(/focus-visible:ring-orange-700/)).toEqual([]);
  });

  it("une seule case à cocher, celle de shared/ui", () => {
    expect(offenders(/type="checkbox"/)).toEqual([]);
  });

  it("le cadre de carte n'est écrit que dans shared/ui", () => {
    expect(offenders(/rounded-xl border border-gray-200 bg-white p-6 shadow-xs/)).toEqual([]);
  });

  it("la suite d'une liste se demande partout par LoadMore", () => {
    expect(offenders(/Charger plus|Résultats suivants|fetchNextPage\(\)\}\s*>/)).toEqual([]);
  });

  it("la bordure d'un champ atteint 3:1 sur blanc (SC 1.4.11)", () => {
    const border = /\bborder-(gray-\d+)\b/.exec(CONTROL)?.[1] ?? "";
    expect(contrastOnWhite(palette(border))).toBeGreaterThanOrEqual(3);
  });

  it("l'anneau de focus d'un champ est orange-700", () => {
    expect(CONTROL).toMatch(/focus:ring-orange-700\b/);
  });
});
