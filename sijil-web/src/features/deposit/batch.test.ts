import { CIN } from "@/mocks/data";
import {
  addFiles,
  holderProblems,
  HOLDER_FIELD,
  newPiece,
  pieceProblems,
  readyCount,
  statusOf,
  withType,
  withValues,
  type Piece,
} from "@/features/deposit/batch";

const pdf = (name = "cin.pdf", lastModified = 1) =>
  new File(["%PDF-1.7"], name, { type: "application/pdf", lastModified });

function filled(piece: Piece): Piece {
  return { ...withType(piece, CIN), values: { documentNumber: "EE123456" } };
}

describe("Lot de pièces", () => {
  it("crée une pièce à compléter, sans type", () => {
    const piece = newPiece(pdf());
    expect(piece).toMatchObject({ code: null, status: "incomplete", values: {}, vip: false });
    expect(piece.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("refuse le même fichier deux fois, et garde les autres", () => {
    const first = addFiles([], [pdf()]);
    const again = addFiles(first.pieces, [pdf(), pdf("rib.pdf")]);
    expect(again.duplicates).toEqual(["cin.pdf"]);
    expect(again.pieces.map((p) => p.file.name)).toEqual(["cin.pdf", "rib.pdf"]);
  });

  it("accepte deux fichiers de même nom modifiés à des moments différents", () => {
    const both = addFiles([], [pdf("scan.pdf", 1), pdf("scan.pdf", 2)]);
    expect(both.pieces).toHaveLength(2);
    expect(both.duplicates).toEqual([]);
  });

  it("retire les valeurs des rubriques absentes du nouveau type, et prend son premier canal", () => {
    const piece = { ...newPiece(pdf()), values: { documentNumber: "EE1", other: "x" } };
    expect(withType(piece, CIN)).toMatchObject({
      code: "CIN",
      values: { documentNumber: "EE1" },
      channel: "BRANCH",
    });
  });

  it("dit ce qui manque à une pièce", () => {
    expect(pieceProblems(newPiece(pdf()), undefined)).toEqual({
      documentType: "Choisissez un type de document",
    });
    const tiff = withType(newPiece(new File(["x"], "scan.tif", { type: "image/tiff" })), CIN);
    expect(pieceProblems(tiff, CIN)).toMatchObject({
      file: expect.stringContaining("Format non admis") as string,
      documentNumber: "Obligatoire",
    });
    expect(pieceProblems(filled(newPiece(pdf())), CIN)).toEqual({});
  });

  it("exige un titulaire", () => {
    expect(holderProblems({ partyType: "CUSTOMER", partyId: " " })).toHaveProperty(HOLDER_FIELD);
    expect(holderProblems({ partyType: "CUSTOMER", partyId: "CLI-42" })).toEqual({});
  });

  it("dit qu'une pièce est prête quand rien ne manque, et garde les états d'envoi", () => {
    const piece = newPiece(pdf());
    expect(statusOf(piece, undefined)).toBe("incomplete");
    expect(statusOf(filled(piece), CIN)).toBe("ready");
    for (const status of ["sending", "deposited", "refused"] as const) {
      expect(statusOf({ ...filled(piece), status }, CIN)).toBe(status);
    }
  });

  it("garde à compléter une pièce dont le serveur a refusé un champ", () => {
    const refused = {
      ...filled(newPiece(pdf())),
      serverErrors: { documentNumber: ["Déjà utilisé"] },
    };
    expect(statusOf(refused, CIN)).toBe("incomplete");
    expect(pieceProblems(refused, CIN)).toEqual({ documentNumber: "Déjà utilisé" });
  });

  it("oublie l'envoi et la lecture quand le type change", () => {
    const read: Piece = {
      ...filled(newPiece(pdf())),
      upload: { session: "s-1", code: "CIN" },
      reading: "read",
      prefilled: ["documentNumber"],
    };
    expect(withType(read, CIN)).toMatchObject({
      upload: undefined,
      reading: undefined,
      prefilled: undefined,
    });
  });

  it("garde à compléter une pièce en cours de lecture", () => {
    expect(statusOf({ ...filled(newPiece(pdf())), reading: "reading" }, CIN)).toBe("incomplete");
  });

  it("retire du pré-rempli un champ que le conseiller modifie", () => {
    const read: Piece = {
      ...filled(newPiece(pdf())),
      values: { documentNumber: "AB123456", expirationDate: "2031-05-01" },
      prefilled: ["documentNumber", "expirationDate"],
    };
    expect(
      withValues(read, { documentNumber: "AB123457", expirationDate: "2031-05-01" }),
    ).toMatchObject({ prefilled: ["expirationDate"] });
  });

  it("compte les pièces prêtes seulement", () => {
    const ready = filled(newPiece(pdf()));
    const empty = newPiece(pdf("rib.pdf"));
    const sent = { ...filled(newPiece(pdf("b.pdf"))), status: "deposited" as const };
    expect(readyCount([ready, empty, sent], { CIN })).toBe(1);
  });
});
