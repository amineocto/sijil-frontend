const REFERENCE_TERMS: [term: string, prefix: string][] = [
  ["documentNumber", "N°"],
  ["cinNumber", "N°"],
  ["passportNumber", "N°"],
  ["titleNumber", "N°"],
  ["tradeRegisterNumber", "N°"],
  ["loanReference", "Réf."],
  ["folderReference", "Réf."],
  ["period", "Période"],
  ["year", "Année"],
];

export function documentReference(metadata: Record<string, unknown>): string | undefined {
  for (const [term, prefix] of REFERENCE_TERMS) {
    const value = metadata[term];
    if (typeof value === "string" && value.trim() !== "") return `${prefix} ${value.trim()}`;
    if (typeof value === "number") return `${prefix} ${String(value)}`;
  }
  return undefined;
}
