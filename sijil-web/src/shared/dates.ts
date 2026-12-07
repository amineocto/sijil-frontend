import { isIsoDate } from "@/shared/validation";

const FRENCH = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const DATE_PLACEHOLDER = "jj/mm/aaaa";

export function isoDateOf(text: string): string | undefined {
  const value = text.trim();
  if (ISO.test(value)) return isIsoDate(value) ? value : undefined;
  const match = FRENCH.exec(value);
  if (!match) return undefined;
  const [, day = "", month = "", year = ""] = match;
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : undefined;
}

export function frenchDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${match[3] ?? ""}/${match[2] ?? ""}/${match[1] ?? ""}`;
}
