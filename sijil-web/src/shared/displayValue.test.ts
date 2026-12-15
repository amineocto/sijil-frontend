import { displayValue } from "@/shared/metadata";

describe("Valeur de métadonnée montrée au conseiller", () => {
  it("dit oui ou non plutôt que true ou false", () => {
    expect(displayValue(true)).toBe("Oui");
    expect(displayValue(false)).toBe("Non");
  });

  it("écrit les dates à la française, heure comprise ou non", () => {
    expect(displayValue("2031-06-20")).toBe("20/06/2031");
    expect(displayValue("2026-12-15T09:30:00Z")).toBe("15/12/2026");
  });

  it("nomme un pays plutôt que son code", () => {
    expect(displayValue("MA", "issuingCountry")).toBe("Maroc");
    expect(displayValue("MA", "titleNumber")).toBe("MA");
  });

  it("montre une liste et un objet sans JSON", () => {
    expect(displayValue(["A1", "B2"])).toBe("A1, B2");
    expect(displayValue({ city: "Rabat", postalCode: "10000" })).toBe(
      "City : Rabat · Postal code : 10000",
    );
  });
});
