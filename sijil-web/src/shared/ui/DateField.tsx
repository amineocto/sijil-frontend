import { useState } from "react";
import { DATE_PLACEHOLDER, frenchDate, isoDateOf } from "@/shared/dates";
import { TextField } from "@/shared/ui/fields";

export interface DateFieldProps {
  label: string;
  description?: string | undefined;
  className?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  value: string;
  onChange: (value: string) => void;
}

export function DateField({ value, onChange, ...field }: DateFieldProps) {
  const [text, setText] = useState(() => frenchDate(value));
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (isoDateOf(text) !== value && text.trim() !== value) setText(frenchDate(value));
  }
  return (
    <TextField
      {...field}
      inputMode="numeric"
      autoComplete="off"
      placeholder={DATE_PLACEHOLDER}
      maxLength={10}
      value={text}
      onChange={(event) => {
        const typed = event.currentTarget.value;
        const next = typed.trim() === "" ? "" : (isoDateOf(typed) ?? typed.trim());
        setText(typed);
        setShown(next);
        onChange(next);
      }}
    />
  );
}
