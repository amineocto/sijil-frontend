import { useSearchParams } from "react-router";
import { PARTY_TYPE_LABELS } from "@/shared/labels";
import { folderPath } from "@/shared/paths";
import type { PartyType } from "@/shared/types";
import { TextLink } from "@/shared/ui";

export function useFolderTrail() {
  const [params] = useSearchParams();
  const type = params.get("partyType") as PartyType | null;
  const id = params.get("partie");
  if (!type || !id || !(type in PARTY_TYPE_LABELS)) return undefined;
  return (
    <>
      <TextLink to={folderPath(type, id)}>{`${PARTY_TYPE_LABELS[type] ?? type} ${id}`}</TextLink>
      <span aria-hidden="true">›</span>
      <span aria-current="page">Déposer un document</span>
    </>
  );
}
