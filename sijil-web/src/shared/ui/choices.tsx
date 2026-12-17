import { useId, type ReactNode } from "react";
import { RequiredMark } from "@/shared/ui/Field";
import { CheckboxField } from "@/shared/ui/fields";

export function CheckboxGroup({
  legend,
  description,
  options,
  values,
  error,
  required = false,
  onChange,
}: {
  legend: string;
  required?: boolean;
  description?: string;
  options: { value: string; label: string }[];
  values: string[];
  error?: string | undefined;
  onChange: (values: string[]) => void;
}) {
  const id = useId();
  const described = [description && `${id}-aide`, error && `${id}-erreur`].filter(Boolean);
  return (
    <fieldset
      className="flex min-w-0 flex-col gap-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={described.length > 0 ? described.join(" ") : undefined}
    >
      <legend className="mb-1.5 text-sm font-medium text-gray-700">
        {legend}
        {required && <RequiredMark />}
      </legend>
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {options.map((o) => (
          <CheckboxField
            key={o.value}
            label={o.label}
            checked={values.includes(o.value)}
            onChange={(e) => {
              const on = e.currentTarget.checked;
              onChange(on ? [...values, o.value] : values.filter((v) => v !== o.value));
            }}
          />
        ))}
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
    </fieldset>
  );
}

export function Switch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        aria-describedby={description ? `${id}-aide` : undefined}
        onChange={(e) => {
          onChange(e.currentTarget.checked);
        }}
        className="mt-0.5 size-4 shrink-0 accent-orange-700"
      />
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium text-gray-900">
          {label}
        </label>
        {description && (
          <p id={`${id}-aide`} className="text-sm text-gray-600">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
