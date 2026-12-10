import { useId } from "react";
import { CONTROL } from "@/shared/ui/Field";

const PARTS = [
  { key: "years", designator: "Y", label: "années", one: "an", many: "ans" },
  { key: "months", designator: "M", label: "mois", one: "mois", many: "mois" },
  { key: "days", designator: "D", label: "jours", one: "jour", many: "jours" },
] as const;

type Key = (typeof PARTS)[number]["key"];
export type Period = Record<Key, string>;

const ISO_PERIOD = /^P(?=\d)(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/;
const EMPTY: Period = { years: "", months: "", days: "" };

export function splitPeriod(period: string | undefined): Period | null {
  if (!period) return EMPTY;
  const match = ISO_PERIOD.exec(period);
  if (!match) return null;
  const [, years, months, weeks, days] = match;
  const allDays = Number(weeks ?? 0) * 7 + Number(days ?? 0);
  return {
    years: years ?? "",
    months: months ?? "",
    days: weeks || days ? String(allDays) : "",
  };
}

export function joinPeriod(period: Period): string | undefined {
  const written = PARTS.filter((p) => Number(period[p.key]) > 0).map(
    (p) => `${String(Number(period[p.key]))}${p.designator}`,
  );
  return written.length > 0 ? `P${written.join("")}` : undefined;
}

export function periodLabel(period: string | undefined): string {
  const split = splitPeriod(period);
  if (!split) return period ?? "";
  return PARTS.filter((p) => Number(split[p.key]) > 0)
    .map((p) => `${split[p.key]} ${Number(split[p.key]) > 1 ? p.many : p.one}`)
    .join(" ");
}

export function PeriodField({
  label,
  description,
  value,
  required = false,
  error,
  onChange,
}: {
  label: string;
  description?: string;
  value: string | undefined;
  required?: boolean;
  error?: string | undefined;
  onChange: (period: string | undefined) => void;
}) {
  const id = useId();
  const split = splitPeriod(value) ?? EMPTY;
  const said = periodLabel(value);
  const described = [description && `${id}-aide`, said && `${id}-lu`, error && `${id}-erreur`]
    .filter(Boolean)
    .join(" ");
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={described || undefined}>
      <legend className="mb-1.5 text-sm font-medium text-gray-700">
        {label}
        {required && (
          <span className="ms-0.5 text-red-700" aria-hidden="true">
            *
          </span>
        )}
      </legend>
      <div className="flex flex-wrap gap-2">
        {PARTS.map((part) => (
          <label key={part.key} className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="number"
              min={0}
              inputMode="numeric"
              aria-label={`${label} : ${part.label}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-erreur` : undefined}
              value={split[part.key]}
              onChange={(e) => {
                onChange(joinPeriod({ ...split, [part.key]: e.currentTarget.value }));
              }}
              className={`${CONTROL} w-24`}
            />
            <span aria-hidden="true">{part.label}</span>
          </label>
        ))}
      </div>
      {said && (
        <p id={`${id}-lu`} className="text-sm text-gray-700">
          Soit {said}.
        </p>
      )}
      {description && (
        <p id={`${id}-aide`} className="text-sm text-gray-600">
          {description}
        </p>
      )}
      {error && (
        <p id={`${id}-erreur`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
