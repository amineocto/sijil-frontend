import { channelsOf } from "@/shared/deposit";
import { fieldsOf } from "@/shared/metadata";
import type { PartyType, PublishedType } from "@/shared/types";
import {
  at,
  fileProblem,
  idProblem,
  metadataProblems,
  PARTY_ID,
  PARTY_ID_HINT,
  type Problems,
} from "@/shared/validation";

export type PieceStatus = "incomplete" | "ready" | "sending" | "deposited" | "refused";

export interface Piece {
  id: string;
  file: File;
  code: string | null;
  values: Record<string, string>;
  channel: string;
  vip: boolean;
  status: PieceStatus;
  refusal?: string | undefined;
  reference?: string | undefined;
  serverErrors?: Record<string, string[]> | undefined;
  documentId?: string | undefined;
  upload?: { session: string; code: string } | undefined;
  reading?: Reading | undefined;
  prefilled?: string[] | undefined;
}

export type Reading = "reading" | "read" | "nothing" | "failed";

export interface Holder {
  partyType: PartyType;
  partyId: string;
}

export const HOLDER_FIELD = "parties/0/id";

const DEFAULT_MAX_SIZE_MB = 50;
const SETTLED: readonly PieceStatus[] = ["sending", "deposited", "refused"];

export function newPiece(file: File): Piece {
  return {
    id: crypto.randomUUID(),
    file,
    code: null,
    values: {},
    channel: "",
    vip: false,
    status: "incomplete",
  };
}

export function sameFile(a: File, b: File): boolean {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
}

export function addFiles(
  pieces: Piece[],
  files: File[],
): { pieces: Piece[]; duplicates: string[] } {
  const next = [...pieces];
  const duplicates: string[] = [];
  for (const file of files) {
    if (next.some((p) => sameFile(p.file, file))) duplicates.push(file.name);
    else next.push(newPiece(file));
  }
  return { pieces: next, duplicates };
}

export function withType(piece: Piece, type: PublishedType): Piece {
  const names = new Set(fieldsOf(type.definition.metadataSchema).map((f) => f.name));
  const channels = channelsOf(type);
  return {
    ...piece,
    code: type.code,
    values: Object.fromEntries(Object.entries(piece.values).filter(([name]) => names.has(name))),
    channel: channels.includes(piece.channel) ? piece.channel : (channels[0] ?? ""),
    serverErrors: undefined,
    upload: undefined,
    reading: undefined,
    prefilled: undefined,
  };
}

export function withValues(piece: Piece, values: Record<string, string>): Piece {
  const kept = piece.prefilled?.filter((name) => values[name] === piece.values[name]);
  return { ...piece, values, serverErrors: undefined, prefilled: kept };
}

export function readsBeforeDeposit(type: PublishedType): boolean {
  const extraction = type.definition.processing?.extraction;
  return extraction !== undefined && extraction !== "NONE";
}

export function pieceProblems(piece: Piece, type: PublishedType | undefined): Problems {
  if (!type) return at("documentType", "Choisissez un type de document");
  const server = Object.fromEntries(
    Object.entries(piece.serverErrors ?? {}).map(([field, messages]) => [
      field,
      messages.join(", "),
    ]),
  );
  return {
    ...at(
      "file",
      fileProblem(
        piece.file,
        type.definition.formats ?? [],
        type.definition.maxSizeMb ?? DEFAULT_MAX_SIZE_MB,
      ),
    ),
    ...metadataProblems(fieldsOf(type.definition.metadataSchema), piece.values),
    ...server,
  };
}

export function holderProblems(holder: Holder): Problems {
  return at(HOLDER_FIELD, idProblem(holder.partyId, PARTY_ID, { hint: PARTY_ID_HINT }));
}

export function statusOf(piece: Piece, type: PublishedType | undefined): PieceStatus {
  if (SETTLED.includes(piece.status)) return piece.status;
  if (piece.reading === "reading") return "incomplete";
  return Object.keys(pieceProblems(piece, type)).length === 0 ? "ready" : "incomplete";
}

export function readyCount(pieces: Piece[], types: Record<string, PublishedType>): number {
  return pieces.filter((p) => statusOf(p, p.code ? types[p.code] : undefined) === "ready").length;
}
