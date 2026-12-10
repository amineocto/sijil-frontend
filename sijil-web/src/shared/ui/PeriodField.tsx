import { useId, useState } from "react";
import { CONTROL } from "@/shared/ui/Field";
import { Chevron } from "@/shared/ui/icons";

const UNITS = [
  { value: "Y", label: "ans" },
  { value: "M", label: "mois" },
  { value: "W", label: "semaines" },
  { value: "D", label: "jours" },
] as const;

export function splitPeriod(period: string | undefined): { amount: string; unit: string } | null {
  if (!period) return { amount: "", unit: "Y" };
  const match = /^P(\d+)([YMWD])$/.exec(period);
  return match ? { amount: match[1] ?? "", unit: match[2] ?? "Y" } : null;
}

export function PeriodField({
  label,
  description,
  value,
  required = false,
  onChange,
}: {
  label: string;
  description?: string;
  value: string | undefined;
  required?: boolean;
  onChange: (period: string | undefined) => void;
}) {
  const id = useId();
  const split = splitPeriod(value);
  const [unit, setUnit] = useState(split?.unit ?? "Y");
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-libelle`} className="text-sm font-medium text-gray-700">
        {label}
        {required && (
          <span className="ms-0.5 text-red-700" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {split === null ? (
        <p className="text-sm text-gray-700">
          Durée composée <code>{value}</code> : modifiable en mode avancé.
        </p>
      ) : (
        <div className="flex gap-2" role="group" aria-labelledby={`${id}-libelle`}>
          <input
            type="number"
            min={1}
            inputMode="numeric"
            aria-label={`${label} : nombre`}
            aria-describedby={description ? `${id}-aide` : undefined}
            value={split.amount}
            onChange={(e) => {
              const n = e.currentTarget.value;
              onChange(n === "" ? undefined : `P${n}${unit}`);
            }}
            className={`${CONTROL} w-28`}
          />
          <span className="relative w-36">
            <select
              aria-label={`${label} : unité`}
              value={unit}
              onChange={(e) => {
                const next = e.currentTarget.value;
                setUnit(next);
                if (split.amount) onChange(`P${split.amount}${next}`);
              }}
              className={`${CONTROL} sijil-select pe-9`}
            >
              {UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </div>
      )}
      {description && (
        <p id={`${id}-aide`} className="text-sm text-gray-600">
          {description}
        </p>
      )}
    </div>
  );
}
