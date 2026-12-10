import { fieldsOf, humanize } from "@/shared/metadata";

import { usePublishedType } from "@/shared/typeQueries";

export function useMetadataLabel(typeCode: string): (name: string) => string {
  const type = usePublishedType(typeCode);
  const titles = new Map(
    fieldsOf(type.data?.definition.metadataSchema).map((field) => [field.name, field.label]),
  );
  return (name) => {
    const title = titles.get(name);
    return title && title !== name ? title : humanize(name);
  };
}
