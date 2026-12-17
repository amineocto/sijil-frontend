import { useId, useState } from "react";
import { CONTROL } from "@/shared/ui/Field";
import { RequiredMark } from "@/shared/ui/Field";
import { CloseIcon } from "@/shared/ui/icons";
import { Button } from "@/shared/ui/Button";

export function ChipsField({
  label,
  description,
  values,
  placeholder,
  normalize = (v) => v,
  error,
  required = false,
  onChange,
}: {
  label: string;
  required?: boolean;
  description?: string;
  values: string[];
  placeholder?: string;
  normalize?: (value: string) => string;
  error?: string | undefined;
  onChange: (values: string[]) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = normalize(draft.trim());
    if (value && !values.includes(value)) onChange([...values, value]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
        {required && <RequiredMark />}
      </label>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`${label} : valeurs`}>
          {values.map((v) => (
            <li
              key={v}
              className="flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 py-0.5 ps-2.5 pe-1 text-sm text-gray-800"
            >
              {v}
              <button
                type="button"
                aria-label={`Retirer ${v}`}
                onClick={() => {
                  onChange(values.filter((x) => x !== v));
                }}
                className="flex size-6 items-center justify-center rounded-full text-gray-500 hover:bg-gray-200 hover:text-gray-900 in-[fieldset:disabled]:hidden"
              >
                <CloseIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 in-[fieldset:disabled]:hidden">
        <input
          id={id}
          value={draft}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [description && `${id}-aide`, error && `${id}-erreur`].filter(Boolean).join(" ") ||
            undefined
          }
          onChange={(e) => {
            setDraft(e.currentTarget.value);
          }}
          onBlur={() => {
            if (draft.trim()) add();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className={`${CONTROL} placeholder:text-gray-500`}
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
          Ajouter
        </Button>
      </div>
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
    </div>
  );
}
