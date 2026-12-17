import { useQuery } from "@tanstack/react-query";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import { formatDate } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { usePublishedTypesByCode } from "@/shared/typeQueries";
import { Heading } from "@/shared/ui";
import { HistoryRows } from "@/features/document/HistoryRows";
import { EmptyState } from "@/shared/ui/states";

const KINDS = { CHANGE: "Changement", CONFIRMATION: "Confirmation" } as const;

function useTypeChanges(id: string, access: Access) {
  return useQuery({
    queryKey: ["document", id, "type-changes", access],
    queryFn: ({ signal }) =>
      call(
        api.GET("/api/documents/{id}/type-changes", {
          params: { path: { id }, header: accessHeaders(access) },
          signal,
        }),
      ),
  });
}

export function TypeChangeHistory({
  id,
  access,
  compact,
}: {
  id: string;
  access: Access;
  compact: boolean;
}) {
  const changes = useTypeChanges(id, access);
  const codes = (changes.data?.items ?? []).flatMap((c) => [c.typeBefore, c.typeAfter]);
  const types = usePublishedTypesByCode(codes);
  const label = (code: string) =>
    (types[code]?.definition as { labels?: { fr?: string } } | undefined)?.labels?.fr ?? code;
  return (
    <>
      <Heading level={3}>Changements de type</Heading>
      <QueryState query={changes}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState
              title="Aucun changement"
              description="Le type n'a jamais été changé ni confirmé."
              headingLevel={4}
            />
          ) : (
            <HistoryRows
              label="Changements de type"
              compact={compact}
              items={items}
              rowKey={(c) => c.revision}
              columns={[
                { header: "Le", cell: (c) => formatDate(c.changedAt) },
                { header: "Décision", cell: (c) => KINDS[c.kind] },
                {
                  header: "Type",
                  cell: (c) =>
                    c.kind === "CONFIRMATION"
                      ? label(c.typeAfter)
                      : `${label(c.typeBefore)} → ${label(c.typeAfter)}`,
                },
                { header: "Motif", cell: (c) => c.reason ?? "—" },
                { header: "Par", cell: (c) => c.author },
              ]}
            />
          )
        }
      </QueryState>
    </>
  );
}
