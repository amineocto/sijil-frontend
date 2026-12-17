import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { PARTY_TYPE_LABELS } from "@/shared/labels";
import { publishedTypeQuery } from "@/shared/typeQueries";
import type { PartyType } from "@/shared/types";
import {
  addFiles,
  readsBeforeDeposit,
  withType,
  type Holder,
  type Piece,
} from "@/features/deposit/batch";
import { useReading } from "@/features/deposit/useReading";

function useFolderHolder(): Holder | undefined {
  const [params] = useSearchParams();
  const partyType = params.get("partyType");
  const partyId = params.get("partie");
  if (!partyType || !partyId || !(partyType in PARTY_TYPE_LABELS)) return undefined;
  return { partyType: partyType as PartyType, partyId };
}

export function useBatch() {
  const client = useQueryClient();
  const folderHolder = useFolderHolder();
  const [holder, setHolderState] = useState<Holder>(
    () => folderHolder ?? { partyType: "CUSTOMER", partyId: "" },
  );
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [selected, setSelected] = useState<string>();
  const [duplicates, setDuplicates] = useState<string[]>([]);

  const change = (id: string, apply: (piece: Piece) => Piece) => {
    setPieces((current) => current.map((p) => (p.id === id ? apply(p) : p)));
  };
  const update = (id: string, patch: Partial<Piece>) => {
    change(id, (p) => ({ ...p, ...patch }));
  };
  const read = useReading(change);

  return {
    pieces,
    selected,
    holder,
    fromFolder: folderHolder !== undefined,
    duplicates,
    add: (files: File[]) => {
      const added = addFiles(pieces, files);
      setPieces(added.pieces);
      setDuplicates(added.duplicates);
      if (!selected) setSelected(added.pieces[pieces.length]?.id);
    },
    select: setSelected,
    remove: (id: string) => {
      const index = pieces.findIndex((p) => p.id === id);
      const rest = pieces.filter((p) => p.id !== id);
      setPieces(rest);
      setDuplicates([]);
      if (selected === id) setSelected((rest[index] ?? rest[index - 1])?.id);
    },
    update,
    setHolder: (patch: Partial<Holder>) => {
      setHolderState((h) => ({ ...h, ...patch }));
    },
    chooseType: async (id: string, code: string | null) => {
      const piece = pieces.find((p) => p.id === id);
      update(id, { code, serverErrors: undefined, reading: undefined, prefilled: undefined });
      if (!code || !piece) return;
      const type = await client.query(publishedTypeQuery(code));
      change(id, (p) => (p.code === code ? withType(p, type) : p));
      if (readsBeforeDeposit(type)) await read(piece, type);
    },
  };
}
