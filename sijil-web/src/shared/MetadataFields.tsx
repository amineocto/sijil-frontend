import type { MetadataField } from "@/shared/metadata";
import { CheckboxField, DateField, SelectField, TextField } from "@/shared/ui";

const PREFILLED = "Lu automatiquement";

export function MetadataFields({
  fields,
  values,
  errors,
  onChange,
  prefilled,
}: {
  fields: MetadataField[];
  values: Record<string, string>;
  errors: Record<string, string[]>;
  onChange: (values: Record<string, string>) => void;
  prefilled?: ReadonlySet<string> | undefined;
}) {
  const set = (name: string, value: string) => {
    onChange({ ...values, [name]: value });
  };
  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => {
        const read = prefilled?.has(field.name) === true;
        const common = {
          label: field.label,
          required: field.required,
          error: errors[field.name]?.join(", "),
          ...(read && { description: PREFILLED, className: "bg-yellow-50" }),
        };
        const value = values[field.name] ?? "";
        switch (field.kind) {
          case "choice":
            return (
              <SelectField
                key={field.name}
                {...common}
                placeholder=""
                options={field.options.map((o) => ({ value: o, label: o }))}
                value={value}
                onChange={(e) => {
                  set(field.name, e.currentTarget.value);
                }}
              />
            );
          case "boolean":
            return (
              <CheckboxField
                key={field.name}
                label={field.label}
                checked={value === "true"}
                onChange={(e) => {
                  set(field.name, String(e.currentTarget.checked));
                }}
              />
            );
          case "date":
            return (
              <DateField
                key={field.name}
                {...common}
                value={value}
                onChange={(next) => {
                  set(field.name, next);
                }}
              />
            );
          default:
            return (
              <TextField
                key={field.name}
                {...common}
                type={field.kind === "number" ? "number" : "text"}
                {...(field.kind === "number" ? { inputMode: "decimal" as const, step: "any" } : {})}
                maxLength={field.maxLength}
                value={value}
                onChange={(e) => {
                  set(field.name, e.currentTarget.value);
                }}
              />
            );
        }
      })}
    </div>
  );
}
