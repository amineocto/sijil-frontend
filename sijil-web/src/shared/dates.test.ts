import { describe, expect, it } from "vitest";
import { frenchDate, isoDateOf } from "@/shared/dates";
import { formatDate } from "@/shared/labels";

describe("dates en français", () => {
  it("lit une date saisie jj/mm/aaaa, avec ou sans zéros", () => {
    expect(isoDateOf("20/05/2031")).toBe("2031-05-20");
    expect(isoDateOf("1/2/2030")).toBe("2030-02-01");
    expect(isoDateOf(" 01.02.2030 ")).toBe("2030-02-01");
    expect(isoDateOf("01-02-2030")).toBe("2030-02-01");
  });

  it("accepte une date déjà au format AAAA-MM-JJ", () => {
    expect(isoDateOf("2031-05-20")).toBe("2031-05-20");
  });

  it("refuse une date absente du calendrier ou incomplète", () => {
    expect(isoDateOf("31/02/2030")).toBeUndefined();
    expect(isoDateOf("12/2030")).toBeUndefined();
    expect(isoDateOf("05/20/2031")).toBeUndefined();
  });

  it("écrit une date AAAA-MM-JJ en jj/mm/aaaa", () => {
    expect(frenchDate("2026-12-01")).toBe("01/12/2026");
    expect(frenchDate("")).toBe("");
  });

  it("affiche une date sans heure le jour dit, quel que soit le fuseau", () => {
    expect(formatDate("2026-12-01")).toBe("01/12/2026");
  });
});
