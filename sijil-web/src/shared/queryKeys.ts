export const queryKeys = {
  catalogueType: (code: string) => ["catalogue-type", code] as const,
  typeReuses: (code: string) => ["type-reuses", code] as const,
  draft: (code: string) => ["draft", code] as const,
  publishedType: (code: string) => ["published-type", code] as const,
  publishedTypes: ["published-types"] as const,
};
