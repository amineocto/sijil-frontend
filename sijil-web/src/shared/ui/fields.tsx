import type { InputHTMLAttributes, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Checkbox, Radio, Textarea, type TextareaProps } from "@awb/ui";
import { twMerge } from "tailwind-merge";
import { CONTROL, Field, RequiredMark, type FieldProps } from "@/shared/ui/Field";
import { Chevron } from "@/shared/ui/icons";

function present<T extends object>(attributes: T): T {
  return Object.fromEntries(
    Object.entries(attributes).filter(([, value]) => value !== undefined),
  ) as T;
}

type Native<T, E = HTMLInputElement> = Omit<T, "id" | "required"> & { ref?: Ref<E> };

export function TextField({
  label,
  description,
  error,
  required,
  hideLabel,
  className,
  ...input
}: FieldProps & Native<InputHTMLAttributes<HTMLInputElement>>) {
  return (
    <Field
      label={label}
      description={description}
      error={error}
      required={required}
      hideLabel={hideLabel}
    >
      {(ids) => (
        <input
          {...input}
          {...ids}
          required={required}
          className={twMerge(CONTROL, "placeholder:text-gray-500", className)}
        />
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  description,
  error,
  required,
  ...textarea
}: FieldProps & Native<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>) {
  return (
    <Field label={label} description={description} error={error} required={required}>
      {(ids) => (
        <Textarea
          {...present(textarea as TextareaProps)}
          {...ids}
          {...(required ? { required: true } : {})}
          autoResize
          variant={error ? "error" : "default"}
        />
      )}
    </Field>
  );
}

export interface Option {
  value: string;
  label: string;
  group?: string;
}

function groupsOf(options: Option[]): [string, Option[]][] {
  const groups = new Map<string, Option[]>();
  for (const option of options) {
    const group = option.group ?? "";
    groups.set(group, [...(groups.get(group) ?? []), option]);
  }
  return [...groups];
}

function OptionList({ options }: { options: Option[] }) {
  if (!options.some((o) => o.group !== undefined)) {
    return options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ));
  }
  return groupsOf(options).map(([group, members]) => (
    <optgroup key={group} label={group}>
      {members.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </optgroup>
  ));
}

export function SelectField({
  label,
  description,
  error,
  required,
  options,
  placeholder,
  hideLabel,
  ...select
}: FieldProps &
  Native<SelectHTMLAttributes<HTMLSelectElement>, HTMLSelectElement> & {
    options: Option[];
    placeholder?: string;
  }) {
  return (
    <Field
      label={label}
      description={description}
      error={error}
      required={required}
      hideLabel={hideLabel}
    >
      {(ids) => (
        <div className="relative">
          <select
            {...select}
            {...ids}
            required={required}
            className={twMerge(CONTROL, "sijil-select pe-9")}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            <OptionList options={options} />
          </select>
          <Chevron />
        </div>
      )}
    </Field>
  );
}

export function FileField({
  label,
  description,
  error,
  required,
  onFile,
  ...input
}: FieldProps &
  Native<Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange">> & {
    onFile: (file: File | null) => void;
  }) {
  return (
    <Field label={label} description={description} error={error} required={required}>
      {(ids) => (
        <input
          {...input}
          {...ids}
          type="file"
          aria-required={required}
          className={`${CONTROL} file:me-3 file:rounded-md file:border-0 file:bg-orange-50 file:px-3 file:py-1 file:font-semibold file:text-orange-700`}
          onChange={(e) => {
            onFile(e.currentTarget.files?.[0] ?? null);
          }}
        />
      )}
    </Field>
  );
}

export function CheckboxField(
  props: { label: string } & Native<InputHTMLAttributes<HTMLInputElement>>,
) {
  return <Checkbox {...props} />;
}

export function RadioGroup({
  legend,
  name,
  options,
  value,
  required = false,
  onChange,
}: {
  legend: string;
  name: string;
  options: Option[];
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-gray-700">
        {legend}
        {required && <RequiredMark />}
      </legend>
      {options.map((o) => (
        <Radio
          key={o.value}
          name={name}
          label={o.label}
          value={o.value}
          checked={value === o.value}
          onChange={() => {
            onChange(o.value);
          }}
        />
      ))}
    </fieldset>
  );
}
