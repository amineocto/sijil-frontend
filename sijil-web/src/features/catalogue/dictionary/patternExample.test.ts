import { describe, expect, it } from "vitest";
import { patternExample } from "@/features/catalogue/dictionary/patternExample";

describe("exemple d'un motif", () => {
  it("donne un exemple au plus long de chaque partie", () => {
    expect(patternExample("^[A-Z]{1,2}[0-9]{1,6}$")).toBe("AB123456");
  });

  it("suit les caractères fixes, les chiffres et les répétitions simples", () => {
    expect(patternExample("^RC-\\d{4}$")).toBe("RC-1234");
    expect(patternExample("^[a-z]+_[0-9]?$")).toBe("abc_1");
  });

  it("rend un exemple qui respecte toujours le motif", () => {
    for (const pattern of ["^[A-Z0-9]{8}$", "^[0-9]{3}[A-Z]$", "^\\d{2}\\.\\d{2}$"]) {
      const example = patternExample(pattern);
      expect(example).toBeDefined();
      expect(new RegExp(pattern).test(example ?? "")).toBe(true);
    }
  });

  it("renonce devant une alternative, un groupe ou une classe niée", () => {
    expect(patternExample("^(CIN|PASS)$")).toBeUndefined();
    expect(patternExample("^[^0-9]+$")).toBeUndefined();
    expect(patternExample("^A|B$")).toBeUndefined();
  });
});
