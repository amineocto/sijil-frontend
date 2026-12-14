import { document } from "@/mocks/data";
import type { DocumentView } from "@/shared/types";
import { groupByFamily, typeLabel, validity } from "@/shared/documentTypes";
import { folderPath, partyTypeOf } from "@/shared/paths";

const TODAY = new Date("2026-11-24T10:00:00Z");
function due(
  expiresAt: string | undefined,
  validityStatus: DocumentView["validityStatus"] = "VALID",
): DocumentView {
  const base = {
    ...document("d", "eer", "STANDARD", {}),
    metadata: { expirationDate: "2099-01-01" },
    validityStatus,
  };
  return expiresAt ? { ...base, expiresAt } : base;
}

describe("Dossier : règles d'affichage", () => {
  it("lit l'échéance calculée par sijil-api, avec un seuil d'alerte à 30 jours", () => {
    expect(validity(due("2031-03-14"), TODAY)).toEqual({ state: "VALID", until: "2031-03-14" });
    expect(validity(due("2026-12-15"), TODAY)).toEqual({
      state: "SOON",
      until: "2026-12-15",
      days: 21,
    });
    expect(validity(due("2026-11-24"), TODAY).state).toBe("SOON");
    expect(validity(due("2026-11-23"), TODAY)).toEqual({ state: "EXPIRED", until: "2026-11-23" });
  });

  it("ne lit jamais la date dans les métadonnées : sans échéance du serveur, pas d'échéance", () => {
    expect(validity(due(undefined), TODAY).state).toBe("NO_END_DATE");
  });

  it("fait primer l'état rendu par le serveur", () => {
    expect(validity(due("2031-03-14", "EXPIRED"), TODAY)).toEqual({
      state: "EXPIRED",
      until: "2031-03-14",
    });
    expect(validity(due(undefined, "EXPIRED"), TODAY)).toEqual({ state: "EXPIRED" });
    expect(validity(due("2031-03-14", "REJECTED"), TODAY)).toEqual({ state: "REJECTED" });
  });

  it("groupe par famille dans l'ordre du catalogue, inconnues et sans famille à la fin", () => {
    const docs = [
      {
        ...document("a", "eer", "STANDARD", {}),
        documentType: { code: "LOAN_OFFER", label: "LOAN_OFFER" },
      },
      { ...document("b", "eer", "STANDARD", {}), documentType: { code: "XYZ", label: "XYZ" } },
      { ...document("c", "eer", "STANDARD", {}), documentType: { code: "CIN", label: "CIN" } },
      {
        ...document("d", "eer", "STANDARD", {}),
        documentType: { code: "LIBRE", label: "LIBRE" },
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
