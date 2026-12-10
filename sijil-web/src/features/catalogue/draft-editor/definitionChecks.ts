import { SHORT_CODE, SHORT_CODE_HINT } from "@/shared/validation";
import { fieldLabel } from "@/features/catalogue/shared/fieldLabels";

export interface DefinitionProblem {
  pointer: string;
  message: string;
}

const PERIOD = /^P(?=\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?$/;
const DOMAIN = /^[a-z][a-z0-9-]{1,31}$/;
const MEDIA_TYPE = /^(application|image|text)\/[a-z0-9][a-z0-9.+-]{0,63}$/;

type Json = Record<string, unknown>;

function obj(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

const RULES: {
  pointer: string;
  check: (value: unknown) => string | undefined;
}[] = [
  { pointer: "/labels/fr", check: (v) => length(v, 1, 120) },
  { pointer: "/labels/ar", check: (v) => length(v, 1, 120) },
  { pointer: "/labels/en", check: (v) => length(v, 1, 120) },
  { pointer: "/description", check: (v) => length(v, 0, 2000) },
  {
    pointer: "/validity/field",
    check: (v) => pattern(v, /^[a-z][A-Za-z0-9]{0,63}$/),
  },
  { pointer: "/validity/duration", check: (v) => period(v) },
  {
    pointer: "/retention/policy",
    check: (v) => pattern(v, SHORT_CODE, SHORT_CODE_HINT),
  },
  {
    pointer: "/retention/eventCode",
    check: (v) => pattern(v, SHORT_CODE, SHORT_CODE_HINT),
  },
  { pointer: "/retention/duration", check: (v) => period(v) },
  { pointer: "/retention/coldAfter", check: (v) => period(v) },
  { pointer: "/retention/legalBasis", check: (v) => length(v, 3, 500) },
  {
    pointer: "/retention/legalReference",
    check: (v) => length(v, 0, 200),
  },
  {
    pointer: "/storage/bucket",
    check: (v) => pattern(v, DOMAIN, "Minuscules, chiffres et -, par exemple eer-pieces"),
  },
  {
    pointer: "/versioning/max",
    check: (v) => range(v, 1, 1000, true),
  },
  {
    pointer: "/maxSizeMb",
    check: (v) => range(v, 1, undefined, false),
  },
  {
    pointer: "/processing/detection/minScore",
    check: (v) => range(v, 0, 1, false),
  },
  {
    pointer: "/processing/detection/mrz",
    check: (v) => pattern(v, /^[A-Z]{1,2}$/, "Une ou deux majuscules"),
  },
  {
    pointer: "/filenet/documentClass",
    check: (v) => pattern(v, /^[A-Za-z][A-Za-z0-9_]{0,63}$/),
  },
  {
    pointer: "/filenet/typeValue",
    check: (v) =>
      pattern(v, /^[^'"\\]{1,128}$/, "Sans apostrophe, guillemet ni barre oblique inverse"),
  },
];

function length(value: unknown, min: number, max: number): string | undefined {
  const s = str(value);
  if (s === undefined) return undefined;
  if (s.length < min)
    return min === 1 ? "ne peut pas être vide" : `au moins ${String(min)} caractères`;
  return s.length > max ? `${String(max)} caractères au plus` : undefined;
}

function pattern(value: unknown, re: RegExp, hint = "format incorrect"): string | undefined {
  const s = str(value);
  return s === undefined || re.test(s) ? undefined : hint;
}

function period(value: unknown): string | undefined {
  return pattern(value, PERIOD, "durée invalide (années, mois, semaines ou jours)");
}

function range(
  value: unknown,
  min: number,
  max: number | undefined,
  integer: boolean,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) return "nombre attendu";
  if (integer && !Number.isInteger(value)) return "nombre entier attendu";
  if (value < min) return `${String(min)} au moins`;
  return max !== undefined && value > max ? `${String(max)} au plus` : undefined;
}

function at(definition: Json, pointer: string): unknown {
  return pointer
    .split("/")
    .slice(1)
    .reduce<unknown>((node, key) => obj(node)[key], definition);
}

export function definitionProblems(definition: Json): DefinitionProblem[] {
  const problems: DefinitionProblem[] = [];
  for (const rule of RULES) {
    const message = rule.check(at(definition, rule.pointer));
    if (message)
      problems.push({ pointer: rule.pointer, message: `${fieldLabel(rule.pointer)} : ${message}` });
  }
  const list = (pointer: string, re: RegExp, hint: string) => {
    const values = at(definition, pointer);
    if (!Array.isArray(values)) return;
    const bad = values.filter((v) => typeof v !== "string" || !re.test(v));
    if (bad.length) {
      problems.push({
        pointer,
        message: `${fieldLabel(pointer)} : ${bad.map(String).join(", ")} — ${hint}`,
      });
    }
  };
  list("/formats", MEDIA_TYPE, "type de fichier inconnu");
  list("/origins/channels", SHORT_CODE, SHORT_CODE_HINT);
  list("/origins/domains", DOMAIN, "minuscules, chiffres et -");
  const keywords = at(definition, "/processing/detection/keywords");
  if (Array.isArray(keywords)) {
    const bad = keywords.filter((k) => typeof k !== "string" || k.length < 2 || k.length > 64);
    if (keywords.length > 50 || bad.length) {
      problems.push({
        pointer: "/processing/detection/keywords",
        message: `${fieldLabel("/processing/detection/keywords")} : 50 au plus, de 2 à 64 caractères chacun`,
      });
    }
  }
  return problems;
}
