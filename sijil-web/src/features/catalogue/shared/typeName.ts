export function typeName(definition: unknown, code: string): string {
  const label = (definition as { labels?: { fr?: string } } | undefined)?.labels?.fr?.trim();
  return label ? `« ${label} »` : code;
}
