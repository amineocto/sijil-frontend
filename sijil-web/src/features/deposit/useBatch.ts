import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { PARTY_TYPE_LABELS } from "@/shared/labels";
import { publishedTypeQuery } from "@/shared/typeQueries";
import type { PartyType } from "@/shared/types";
import { addFiles, withType, type Holder, type Piece } from "@/features/deposit/batch";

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

  const update = (id: string, patch: Partial<Piece>) => {
    setPieces((current) => current.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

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
    update,
    setHolder: (patch: Partial<Holder>) => {
      setHolderState((h) => ({ ...h, ...patch }));
    },
    chooseType: async (id: string, code: string | null) => {
      update(id, { code, serverErrors: undefined });
      if (!code) return;
      const type = await client.query(publishedTypeQuery(code));
      setPieces((current) =>
        current.map((p) => (p.id === id && p.code === code ? withType(p, type) : p)),
      );
    },
  };
}
