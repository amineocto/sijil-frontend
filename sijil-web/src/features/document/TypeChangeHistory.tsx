import { useQuery } from "@tanstack/react-query";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import { formatDate } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { usePublishedTypesByCode } from "@/shared/typeQueries";
import { Heading, Table, Td, Th } from "@/shared/ui";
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

export function TypeChangeHistory({ id, access }: { id: string; access: Access }) {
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
            <Table aria-label="Changements de type">
              <thead>
                <tr>
                  <Th scope="col">Le</Th>
                  <Th scope="col">Décision</Th>
                  <Th scope="col">Type</Th>
                  <Th scope="col">Motif</Th>
                  <Th scope="col">Par</Th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.revision}>
                    <Td>{formatDate(c.changedAt)}</Td>
                    <Td>{KINDS[c.kind]}</Td>
                    <Td>
                      {c.kind === "CONFIRMATION"
                        ? label(c.typeAfter)
                        : `${label(c.typeBefore)} → ${label(c.typeAfter)}`}
                    </Td>
                    <Td>{c.reason ?? "—"}</Td>
                    <Td>{c.author}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </QueryState>
    </>
  );
}
