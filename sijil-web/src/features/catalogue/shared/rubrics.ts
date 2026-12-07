/** Rubriques de l'éditeur (09-fronts.md) et clés de la définition qu'elles portent. */
export interface Rubric {
  id: string;
  label: string;
  /** Clés éditées en JSON dans cette rubrique. */
  jsonKeys: readonly string[];
  /** Clés éditées par des champs de formulaire dans cette rubrique. */
  fieldKeys: readonly string[];
}

export const RUBRICS: readonly Rubric[] = [
  {
    id: "identity",
    label: "Identité",
    fieldKeys: ["labels", "family", "level"],
    jsonKeys: ["parties"],
  },
  {
    id: "metadata",
    label: "Métadonnées",
    fieldKeys: [],
    jsonKeys: ["metadataSchema"],
  },
  { id: "validity", label: "Validité", fieldKeys: [], jsonKeys: ["validity"] },
  {
    id: "retention",
    label: "Rétention",
    fieldKeys: [],
    jsonKeys: ["retention"],
  },
  {
    id: "storage",
    label: "Stockage",
    fieldKeys: [],
    jsonKeys: ["storage", "versioning", "formats", "maxSizeMb"],
  },
  {
    id: "processing",
    label: "Traitements",
    fieldKeys: [],
    jsonKeys: ["origins", "processing"],
  },
  {
    id: "sensitivity",
    label: "Sensibilité et visibilité",
    fieldKeys: ["sensitivity"],
    jsonKeys: ["visibility", "reuse"],
  },
  { id: "filenet", label: "FileNet", fieldKeys: [], jsonKeys: ["filenet"] },
];

export const JSON_KEYS: readonly string[] = RUBRICS.flatMap((r) => r.jsonKeys);

/** Pointeur dans la définition, sans le préfixe `definition/` des erreurs du catalogue. */
export function definitionPointer(field: string): string {
  return `/${field.replace(/^\/?(definition(\/|$))?/, "").replace(/^\//, "")}`;
}

/** Clé de premier niveau d'un pointeur JSON (`/retention/duration` → `retention`). */
export function topLevelKey(pointer: string): string {
  return definitionPointer(pointer).slice(1).split("/")[0] ?? "";
}

/** Rubrique qui porte une erreur, d'après son pointeur JSON ; « Identité » par défaut. */
export function rubricOf(pointer: string): Rubric {
  const key = topLevelKey(pointer);
  return (
    RUBRICS.find((r) => r.jsonKeys.includes(key) || r.fieldKeys.includes(key)) ??
    (RUBRICS[0] as Rubric)
  );
}
