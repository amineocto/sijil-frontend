import { describe, expect, it } from "vitest";

const sources = import.meta.glob<string>(
  ["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}", "!../api/**", "!../mocks/**"],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

describe("vocabulaire visible", () => {
  it("dit « parcours », jamais « domaine », dans les textes de l'interface (AUD-20261214-F13)", () => {
    const offending = Object.entries(sources)
      .filter(([, text]) => /domaine/i.test(text))
      .map(([path]) => path);
    expect(offending).toEqual([]);
  });
});
