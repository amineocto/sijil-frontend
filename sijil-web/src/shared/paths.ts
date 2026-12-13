import type { PartyType } from "@/shared/types";

const SEGMENTS: Record<PartyType, string> = {
  CUSTOMER: "client",
  PERSON: "personne",
  ACCOUNT: "compte",
};

export function isFolderKind(kind: string): kind is PartyType {
  return kind in SEGMENTS;
}

export function folderPath(type: PartyType, id: string): string {
  return `/dossiers/${SEGMENTS[type]}/${encodeURIComponent(id)}`;
}

export function partyTypeOf(segment: string | undefined): PartyType | undefined {
  const entry = Object.entries(SEGMENTS).find(([, value]) => value === segment);
  return entry?.[0] as PartyType | undefined;
}
