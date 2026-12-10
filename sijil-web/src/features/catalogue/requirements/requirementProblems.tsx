import type { FieldError } from "@/shared/http/ApiError";
import { definitionPointer } from "@/features/catalogue/shared/rubrics";
import { errorLabel } from "@/features/catalogue/shared/labels";

const FIELD_NAMES: Record<string, string> = {
  label: "libellé",
  id: "identifiant",
  anyOf: "types acceptés",
  count: "nombre de pièces",
  for: "parties concernées",
  freshness: "fraîcheur",
  minAssurance: "confiance minimale",
  when: "conditions",
};

export function problemList(
  codeProblem: string | undefined,
  problems: Record<string, string>,
): string[] {
  const list = codeProblem ? [`Code du jeu : ${codeProblem}`] : [];
  for (const [key, message] of Object.entries(problems)) {
    if (key === "label") list.push(`Libellé du jeu : ${message}`);
    else if (key === "requirements") list.push(message);
    else {
      const [index = "0", field = ""] = key.split(".");
      list.push(
        `Exigence ${String(Number(index) + 1)}, ${FIELD_NAMES[field] ?? field} : ${message}`,
      );
    }
  }
  return list;
}

export function describeField(error: FieldError): string {
  return `${fieldLabel(error.field)} : ${errorLabel(error.code)}`;
}

function fieldLabel(pointer: string): string {
  const [, root, index, key] = definitionPointer(pointer).split("/");
  if (root === "requirements" && index !== undefined) {
    const n = Number(index) + 1;
    return `Exigence ${String(n)}${key ? `, ${FIELD_NAMES[key] ?? key}` : ""}`;
  }
  return root ? (FIELD_NAMES[root] ?? root) : "Définition";
}
