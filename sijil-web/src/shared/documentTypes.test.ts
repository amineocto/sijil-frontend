import { document } from "@/mocks/data";
import { groupByFamily, typeLabel, validity } from "@/shared/documentTypes";
import { folderPath, partyTypeOf } from "@/shared/paths";

const TODAY = new Date("2026-11-24T10:00:00Z");
const expiring = (date: string) => document("d", "eer", "STANDARD", { expirationDate: date });

describe("Dossier : règles d'affichage", () => {
  it("lit la validité dans la date d'expiration, avec un seuil d'alerte à 30 jours", () => {
    expect(validity(expiring("2031-03-14"), TODAY)).toEqual({
      state: "VALID",
      until: "2031-03-14",
    });
    expect(validity(expiring("2026-12-15"), TODAY)).toEqual({
      state: "SOON",
      until: "2026-12-15",
      days: 21,
    });
    expect(validity(expiring("2026-11-24"), TODAY).state).toBe("SOON");
    expect(validity(expiring("2026-11-23"), TODAY)).toEqual({
      state: "EXPIRED",
      until: "2026-11-23",
    });
    expect(validity(document("d", "eer", "STANDARD", {}), TODAY).state).toBe("NO_END_DATE");
    expect(validity(expiring("14/03/2031"), TODAY).state).toBe("NO_END_DATE");
  });

  it("groupe par famille dans l'ordre du catalogue, inconnues et sans famille à la fin", () => {
    const docs = [
      {
        ...document("a", "eer", "STANDARD", {}),
        documentTypeRef: { code: "LOAN_OFFER", label: "LOAN_OFFER" },
      },
      { ...document("b", "eer", "STANDARD", {}), documentTypeRef: { code: "XYZ", label: "XYZ" } },
      { ...document("c", "eer", "STANDARD", {}), documentTypeRef: { code: "CIN", label: "CIN" } },
      {
        ...document("d", "eer", "STANDARD", {}),
        documentTypeRef: { code: "LIBRE", label: "LIBRE" },
      },
    ];
    const types = {
      LOAN_OFFER: { label: "Offre de prêt", family: "CREDIT" },
      CIN: { label: "Carte d'identité nationale", family: "IDENTITY" },
      LIBRE: { label: "Libre", family: "PATRIMOINE" },
    };
    expect(groupByFamily(docs, types).map((g) => g.label)).toEqual([
      "Identité",
      "Crédit",
      "PATRIMOINE",
      "Autres documents",
    ]);
    expect(typeLabel("XYZ", types)).toBe("XYZ");
  });

  it("met la partie dans l'adresse du dossier et l'en relit", () => {
    expect(folderPath("CUSTOMER", "CLI/42")).toBe("/dossiers/client/CLI%2F42");
    expect(partyTypeOf("personne")).toBe("PERSON");
    expect(partyTypeOf("inconnu")).toBeUndefined();
  });
});
