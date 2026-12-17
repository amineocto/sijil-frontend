import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/shared/ui/states";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import { formatDate, formatSize, statusLabel } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { Heading, Table, Tag, Td, Th } from "@/shared/ui";
import { formatLabel } from "@/shared/validation";
import { TypeChangeHistory } from "@/features/document/TypeChangeHistory";

function historyQuery(id: string, part: string, access: Access) {
  return { queryKey: ["document", id, part, access] } as const;
}

function useVersions(id: string, access: Access) {
  return useQuery({
    ...historyQuery(id, "versions", access),
    queryFn: ({ signal }) =>
      call(
        api.GET("/api/documents/{id}/versions", {
          params: { path: { id }, header: accessHeaders(access) },
          signal,
        }),
      ),
  });
}

function useRevisions(id: string, access: Access) {
  return useQuery({
    ...historyQuery(id, "metadata-revisions", access),
    queryFn: ({ signal }) =>
      call(
        api.GET("/api/documents/{id}/metadata-revisions", {
          params: { path: { id }, header: accessHeaders(access) },
          signal,
        }),
      ),
  });
}

function useUsages(id: string, access: Access) {
  return useQuery({
    ...historyQuery(id, "usages", access),
    queryFn: ({ signal }) =>
      call(
        api.GET("/api/documents/{id}/usages", {
          params: { path: { id }, header: accessHeaders(access) },
          signal,
        }),
      ),
  });
}

export function DocumentHistory({ id, access }: { id: string; access: Access }) {
  const versions = useVersions(id, access);
  const revisions = useRevisions(id, access);
  const usages = useUsages(id, access);
  return (
    <div className="flex flex-col gap-4">
      <Heading level={3}>Versions</Heading>
      <QueryState query={versions}>
        {({ items }) => (
          <Table aria-label="Versions">
            <thead>
              <tr>
                <Th scope="col">Version</Th>
                <Th scope="col">Reçue le</Th>
                <Th scope="col">État</Th>
                <Th scope="col">Contenu</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((v) => (
                <tr key={v.number}>
                  <Td>
                    {v.number} {v.current && <Tag variant="primary">courante</Tag>}
                  </Td>
                  <Td>{formatDate(v.receivedAt)}</Td>
                  <Td>{statusLabel(v.status)}</Td>
                  <Td>
                    {formatLabel(v.mediaType)}, {formatSize(v.size)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryState>
      <Heading level={3}>Historique des métadonnées</Heading>
      <QueryState query={revisions}>
        {({ items }) => (
          <Table aria-label="Historique des métadonnées">
            <thead>
              <tr>
                <Th scope="col">Révision</Th>
                <Th scope="col">Le</Th>
                <Th scope="col">Par</Th>
                <Th scope="col">Motif</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.number}>
                  <Td>{r.number}</Td>
                  <Td>{formatDate(r.revisedAt)}</Td>
                  <Td>{r.author}</Td>
                  <Td>{r.reason ?? "Dépôt"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryState>
      <TypeChangeHistory id={id} access={access} />
      <Heading level={3}>Usages par d&apos;autres parcours</Heading>
      <QueryState query={usages}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState
              title="Aucun usage"
              description="Aucun autre parcours n'a consulté ce document."
              headingLevel={4}
            />
          ) : (
            <Table aria-label="Usages">
              <thead>
                <tr>
                  <Th scope="col">Parcours</Th>
                  <Th scope="col">Jour</Th>
                  <Th scope="col">Finalité</Th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={`${u.domain}-${u.day}-${u.clientId}`}>
                    <Td>{u.domain}</Td>
                    <Td>{formatDate(u.day)}</Td>
                    <Td>{u.purpose}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </QueryState>
    </div>
  );
}
