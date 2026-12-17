import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/shared/ui/states";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import { formatDate, formatSize, statusLabel } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { Heading, Tag } from "@/shared/ui";
import { HistoryRows } from "@/features/document/HistoryRows";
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

export function DocumentHistory({
  id,
  access,
  compact = false,
}: {
  id: string;
  access: Access;
  compact?: boolean;
}) {
  const versions = useVersions(id, access);
  const revisions = useRevisions(id, access);
  const usages = useUsages(id, access);
  return (
    <div className="flex flex-col gap-4">
      <TypeChangeHistory id={id} access={access} compact={compact} />
      <Heading level={3}>Versions</Heading>
      <QueryState query={versions}>
        {({ items }) => (
          <HistoryRows
            label="Versions"
            compact={compact}
            items={items}
            rowKey={(v) => v.number}
            columns={[
              {
                header: "Version",
                cell: (v) => (
                  <>
                    {v.number} {v.current && <Tag variant="primary">courante</Tag>}
                  </>
                ),
              },
              { header: "Reçue le", cell: (v) => formatDate(v.receivedAt) },
              { header: "État", cell: (v) => statusLabel(v.status) },
              {
                header: "Contenu",
                cell: (v) => `${formatLabel(v.mediaType)}, ${formatSize(v.size)}`,
              },
            ]}
          />
        )}
      </QueryState>
      <Heading level={3}>Historique des métadonnées</Heading>
      <QueryState query={revisions}>
        {({ items }) => (
          <HistoryRows
            label="Historique des métadonnées"
            compact={compact}
            items={items}
            rowKey={(r) => r.number}
            columns={[
              { header: "Révision", cell: (r) => r.number },
              { header: "Le", cell: (r) => formatDate(r.revisedAt) },
              { header: "Par", cell: (r) => r.author },
              { header: "Motif", cell: (r) => r.reason ?? "Dépôt" },
            ]}
          />
        )}
      </QueryState>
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
            <HistoryRows
              label="Usages"
              compact={compact}
              items={items}
              rowKey={(u) => `${u.domain}-${u.day}-${u.clientId}`}
              columns={[
                { header: "Parcours", cell: (u) => u.domain },
                { header: "Jour", cell: (u) => formatDate(u.day) },
                { header: "Finalité", cell: (u) => u.purpose },
              ]}
            />
          )
        }
      </QueryState>
    </div>
  );
}
