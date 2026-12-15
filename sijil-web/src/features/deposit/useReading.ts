import { useRef } from "react";
import { api, call } from "@/shared/api";
import { channelsOf, sendFile } from "@/shared/deposit";
import type { PublishedType } from "@/shared/types";
import type { Piece } from "@/features/deposit/batch";

export const POLL_MS = 1000;
export const POLLS = 30;
export const VIRUS = "Fichier refusé : virus détecté.";

type Change = (piece: Piece) => Piece;
type Result = { status: string; metadata?: Record<string, string> | undefined };

const NO_PROGRESS = () => undefined;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function settled(piece: Piece, result: Result): Piece {
  switch (result.status) {
    case "READ": {
      const filled = Object.entries(result.metadata ?? {}).filter(
        ([name]) => !piece.values[name]?.trim(),
      );
      return {
        ...piece,
        reading: "read",
        values: { ...piece.values, ...Object.fromEntries(filled) },
        prefilled: filled.map(([name]) => name),
      };
    }
    case "NOTHING_FOUND":
      return { ...piece, reading: "nothing" };
    case "INFECTED":
      return { ...piece, reading: undefined, upload: undefined, status: "refused", refusal: VIRUS };
    default:
      return { ...piece, reading: "failed" };
  }
}

export function useReading(change: (id: string, apply: Change) => void) {
  const attempts = useRef(new Map<string, number>());

  return async (piece: Piece, type: PublishedType) => {
    const attempt = (attempts.current.get(piece.id) ?? 0) + 1;
    attempts.current.set(piece.id, attempt);
    const code = type.code;
    const ifStill = (id: string, expected: string, apply: Change) => {
      change(id, (p) =>
        p.code === expected && attempts.current.get(id) === attempt ? apply(p) : p,
      );
    };
    const channels = channelsOf(type);
    ifStill(piece.id, code, (p) => ({ ...p, reading: "reading", upload: undefined }));
    let session: string | undefined;
    try {
      session = await sendFile(
        type,
        piece.file,
        `${piece.id}-reading-${String(attempt)}`,
        channels.includes(piece.channel) ? piece.channel : (channels[0] ?? ""),
        NO_PROGRESS,
      );
      const id = session;
      ifStill(piece.id, code, (p) => ({ ...p, upload: { session: id, code } }));
      const path = { params: { path: { id } } };
      let result: Result = await call(api.POST("/api/upload-sessions/{id}/readings", path));
      for (let poll = 0; result.status === "REQUESTED" && poll < POLLS; poll++) {
        await wait(POLL_MS);
        result = await call(api.GET("/api/upload-sessions/{id}/reading", path));
      }
      ifStill(piece.id, code, (p) => settled(p, result));
    } catch {
      ifStill(piece.id, code, (p) => ({ ...p, reading: "failed" }));
    }
  };
}
