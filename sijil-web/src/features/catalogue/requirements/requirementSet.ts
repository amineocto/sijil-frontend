import { type Schemas } from "@/shared/api";

export type Definition = Schemas["RequirementSetDefinition"];
export type Requirement = Definition["requirements"][number];
export type Scalar = string | number | boolean;

export const ASSURANCE_LABELS: Record<string, string> = {
  DECLARE: "Déclarée par le client",
  CONTROLE_AUTO: "Contrôlée automatiquement",
  VERIFIE_PARCOURS: "Vérifiée par le parcours",
  SOURCE_OFFICIELLE: "Issue d'une source officielle",
};

const ID = /^[a-z][a-z0-9_-]{0,31}$/;

export function idOf(label: string): string {
  const slug = label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/, "");
  return /^[a-z]/.test(slug) ? slug : slug ? `e-${slug}`.slice(0, 32) : "";
}

export function problemsOf(d: Definition): Record<string, string> {
  const out: Record<string, string> = {};
  if (d.label.trim().length < 3) out["label"] = "Au moins 3 caractères";
  if (d.requirements.length === 0) out["requirements"] = "Ajoutez au moins une exigence";
  const ids = new Set<string>();
  d.requirements.forEach((r, i) => {
    if (!ID.test(r.id)) out[`${String(i)}.id`] = "Une minuscule puis lettres, chiffres, - ou _";
    else if (ids.has(r.id)) out[`${String(i)}.id`] = "Déjà utilisé par une autre exigence";
    ids.add(r.id);
    if (r.anyOf.length === 0) out[`${String(i)}.anyOf`] = "Choisissez au moins un type";
    if (r.for?.roles && r.for.roles.length === 0)
      out[`${String(i)}.for`] = "Choisissez au moins un rôle";
  });
  return out;
}

export function cleaned(d: Definition): Definition {
  return {
    ...d,
    label: d.label.trim(),
    requirements: d.requirements.map((r) => {
      const when = Object.fromEntries(
        Object.entries(r.when ?? {}).filter(([, v]) => !Array.isArray(v) || v.length > 0),
      );
      const rest: Requirement = { ...r };
      delete rest.when;
      return Object.keys(when).length ? { ...rest, when } : rest;
    }),
  };
}

export const NEW_REQUIREMENT: Requirement = {
  id: "",
  label: "",
  anyOf: [],
  freshness: "VALID_ON_DATE",
};
