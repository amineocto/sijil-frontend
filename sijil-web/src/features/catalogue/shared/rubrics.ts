export interface Rubric {
  id: string;
  label: string;
  partKeys: readonly string[];
  fieldKeys: readonly string[];
}

export const RUBRICS: readonly Rubric[] = [
  {
    id: "identity",
    label: "Identité",
    fieldKeys: ["labels", "family", "level"],
    partKeys: ["parties"],
  },
  {
    id: "metadata",
    label: "Métadonnées",
    fieldKeys: [],
    partKeys: ["metadataSchema"],
  },
  { id: "validity", label: "Validité", fieldKeys: [], partKeys: ["validity"] },
  {
    id: "retention",
    label: "Rétention",
    fieldKeys: [],
    partKeys: ["retention"],
  },
  {
    id: "storage",
    label: "Stockage",
    fieldKeys: [],
    partKeys: ["storage", "versioning", "formats", "maxSizeMb"],
  },
  {
    id: "processing",
    label: "Traitements",
    fieldKeys: [],
    partKeys: ["origins", "processing"],
  },
  {
    id: "sensitivity",
    label: "Sensibilité et visibilité",
    fieldKeys: ["sensitivity"],
    partKeys: ["visibility", "reuse"],
  },
  { id: "filenet", label: "FileNet", fieldKeys: [], partKeys: ["filenet"] },
];

export const PART_KEYS: readonly string[] = RUBRICS.flatMap((r) => r.partKeys);

export function definitionPointer(field: string): string {
  return `/${field.replace(/^\/?(definition(\/|$))?/, "").replace(/^\//, "")}`;
}

export function topLevelKey(pointer: string): string {
  return definitionPointer(pointer).slice(1).split("/")[0] ?? "";
}

export function rubricOf(pointer: string): Rubric {
  const key = topLevelKey(pointer);
  return (
    RUBRICS.find((r) => r.partKeys.includes(key) || r.fieldKeys.includes(key)) ??
    (RUBRICS[0] as Rubric)
  );
}
