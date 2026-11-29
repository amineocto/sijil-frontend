import { type Schemas } from "@/shared/api";
import { type Term, type TermFormat } from "@/features/catalogue/dictionary/terms";
import { at, textProblem, type Problems } from "@/shared/validation";

const CODE = /^[a-z][A-Za-z0-9]{0,63}$/;

export interface Values {
  code: string;
  labelFr: string;
  labelAr: string;
  labelEn: string;
  definition: string;
  format: TermFormat;
  maxLength: string;
  pattern: string;
  values: string[];
  minimum: string;
  maximum: string;
  personalData: Schemas["PersonalData"];
  filenetProperty: string;
  status: Term["status"];
}

export const EMPTY: Values = {
  code: "",
  labelFr: "",
  labelAr: "",
  labelEn: "",
  definition: "",
  format: "TEXT",
  maxLength: "",
  pattern: "",
  values: [],
  minimum: "",
  maximum: "",
  personalData: "AUCUNE",
  filenetProperty: "",
  status: "ACTIF",
};

export function valuesOf(t: Term): Values {
  const text = (v: string | number | null | undefined) => (v == null ? "" : String(v));
  return {
    code: t.code,
    labelFr: t.labelFr,
    labelAr: text(t.labelAr),
    labelEn: text(t.labelEn),
    definition: text(t.definition),
    format: t.format,
    maxLength: text(t.maxLength),
    pattern: text(t.pattern),
    values: t.values,
    minimum: text(t.minimum),
    maximum: text(t.maximum),
    personalData: t.personalData,
    filenetProperty: text(t.filenetProperty),
    status: t.status,
  };
}

export function termProblems(v: Values, creating: boolean): Problems {
  const isNumber = v.format === "INTEGER" || v.format === "NUMBER";
  const numberProblem = (s: string) => {
    if (!s.trim()) return undefined;
    const n = Number(s);
    if (!Number.isFinite(n)) return "Nombre attendu";
    return v.format === "INTEGER" && !Number.isInteger(n) ? "Nombre entier attendu" : undefined;
  };
  const max = Number(v.maxLength);
  return {
    ...at(
      "code",
      creating && !CODE.test(v.code)
        ? "Une minuscule puis lettres et chiffres, sans espace"
        : undefined,
    ),
    ...at("labelFr", textProblem(v.labelFr, { required: true, max: 120 })),
    ...at("labelAr", textProblem(v.labelAr, { max: 120 })),
    ...at("labelEn", textProblem(v.labelEn, { max: 120 })),
    ...at("definition", textProblem(v.definition, { max: 1000 })),
    ...at("filenetProperty", textProblem(v.filenetProperty, { max: 128 })),
    ...(v.format === "TEXT"
      ? {
          ...at(
            "maxLength",
            v.maxLength.trim() && !(Number.isInteger(max) && max >= 1 && max <= 100000)
              ? "Nombre entier de 1 à 100 000"
              : undefined,
          ),
          ...at("pattern", patternProblem(v.pattern)),
        }
      : {}),
    ...(v.format === "ENUM"
      ? at(
          "values",
          v.values.length === 0
            ? "Ajoutez au moins une valeur"
            : v.values.length > 200
              ? "200 valeurs au plus"
              : v.values.some((x) => x.length > 120)
                ? "Chaque valeur fait 120 caractères au plus"
                : undefined,
        )
      : {}),
    ...(isNumber
      ? {
          ...at("minimum", numberProblem(v.minimum)),
          ...at(
            "maximum",
            numberProblem(v.maximum) ??
              (v.minimum.trim() && v.maximum.trim() && Number(v.minimum) > Number(v.maximum)
                ? "Le maximum doit être supérieur ou égal au minimum"
                : undefined),
          ),
        }
      : {}),
  };
}

function patternProblem(pattern: string): string | undefined {
  if (!pattern.trim()) return undefined;
  if (pattern.length > 200) return "200 caractères au plus";
  try {
    new RegExp(pattern, "u");
    return undefined;
  } catch {
    return "Expression régulière invalide";
  }
}

export function termsOf(v: Values) {
  const text = (s: string) => (s.trim() ? s.trim() : undefined);
  const number = (s: string) => (s.trim() ? Number(s) : undefined);
  const isText = v.format === "TEXT";
  const isNumber = v.format === "INTEGER" || v.format === "NUMBER";
  return Object.fromEntries(
    Object.entries({
      labelFr: v.labelFr.trim(),
      labelAr: text(v.labelAr),
      labelEn: text(v.labelEn),
      definition: text(v.definition),
      maxLength: isText ? number(v.maxLength) : undefined,
      pattern: isText ? text(v.pattern) : undefined,
      values: v.format === "ENUM" ? v.values : undefined,
      minimum: isNumber ? number(v.minimum) : undefined,
      maximum: isNumber ? number(v.maximum) : undefined,
      personalData: v.personalData,
      filenetProperty: text(v.filenetProperty),
    }).filter(([, value]) => value !== undefined),
  ) as Schemas["MetadataTermUpdate"];
}
