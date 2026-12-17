import { useId, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";

export interface FieldProps {
  label: string;
  description?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  hideLabel?: boolean | undefined;
}

interface FieldIds {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

export function Field({
  label,
  description,
  error,
  required,
  hideLabel,
  children,
}: FieldProps & { children: (ids: FieldIds) => ReactNode }) {
  const id = useId();
  const described = [description && `${id}-aide`, error && `${id}-erreur`].filter(Boolean);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-gray-700"}>
        {label}
        {required && <RequiredMark />}
      </label>
      {children({
        id,
        ...(described.length > 0 ? { "aria-describedby": described.join(" ") } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {description && (
        <p id={`${id}-aide`} className="text-sm text-gray-600">
          {description}
        </p>
      )}
      {error && (
        <p id={`${id}-erreur`} className="flex items-start gap-1 text-sm text-red-700">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function RequiredMark() {
  return (
    <span className="ms-0.5 text-red-700" aria-hidden="true">
      *
    </span>
  );
}

export const CONTROL =
  "h-10 w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900 outline-none transition-colors hover:border-gray-700 focus:border-orange-700 focus:ring-2 focus:ring-orange-700 aria-[invalid=true]:border-red-500 disabled:bg-gray-50 disabled:text-gray-500 sm:text-sm";
