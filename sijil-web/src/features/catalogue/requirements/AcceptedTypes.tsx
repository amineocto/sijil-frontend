import { useState } from "react";
import type { TypeInfo } from "@/shared/documentTypes";
import { SelectField } from "@/shared/ui";
import { CloseIcon } from "@/shared/ui/icons";

export function AcceptedTypes({
  accepted,
  types,
  readOnly,
  error,
  onChange,
}: {
  accepted: string[];
  types: Record<string, TypeInfo>;
  readOnly: boolean;
  error: string | undefined;
  onChange: (accepted: string[]) => void;
}) {
  const [pick, setPick] = useState("");
  const nameOf = (code: string) => types[code]?.label ?? code;
  const available = Object.entries(types)
    .filter(([code]) => !accepted.includes(code))
    .map(([code, t]) => ({ value: code, label: `${t.label ?? code} (${code})` }))
    .sort((a, b) => a.label.localeCompare(b.label, "fr"));
  return (
    <div className="flex flex-col gap-2">
      {readOnly ? (
        <p className="text-sm font-medium text-gray-700">Types de document acceptés</p>
      ) : (
        <SelectField
          label="Types de document acceptés"
          required
          description="Un seul des types choisis suffit."
          placeholder={available.length ? "Ajouter un type" : "Aucun autre type"}
          options={available}
          value={pick}
          error={error}
          onChange={(e) => {
            const code = e.currentTarget.value;
            if (code) onChange([...accepted, code]);
            setPick("");
          }}
        />
      )}
      {accepted.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Types acceptés">
          {accepted.map((code) => (
            <li
              key={code}
              className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-white py-0.5 ps-3 pe-1 text-sm text-gray-800"
            >
              {nameOf(code)}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Retirer ${nameOf(code)}`}
                  title="Retirer"
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:outline-none"
                  onClick={() => {
                    onChange(accepted.filter((c) => c !== code));
                  }}
                >
                  <CloseIcon className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
