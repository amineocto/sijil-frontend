import type { Plugin } from "vite";

export const AWB_STYLESHEET = "@awb/ui/dist/style.css";

const EMBEDDED_FONT = /@font-face\{[^}]*url\(data:font\/[^}]*\}/g;

export function withoutEmbeddedFonts(css: string): string {
  const stripped = css.replace(EMBEDDED_FONT, "");
  if (stripped.includes("url(data:font")) {
    throw new Error("police embarquée restante dans la feuille d'@awb/ui");
  }
  return stripped;
}

export function inAwbLayer(css: string): string {
  return `@layer awb{${css}}`;
}

export function awbStylesheetFonts(): Plugin {
  return {
    name: "sijil-awb-polices",
    enforce: "pre",
    transform(code, id) {
      return id.split("?")[0]?.endsWith(AWB_STYLESHEET)
        ? inAwbLayer(withoutEmbeddedFonts(code))
        : null;
    },
  };
}
