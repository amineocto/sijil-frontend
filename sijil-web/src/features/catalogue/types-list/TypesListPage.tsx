import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { EmptyState } from "@sijil/ui-kit";
import { api, call, type TypeStatus } from "@/shared/api";
import { STATUS_LABELS } from "@/features/catalogue/shared/labels";
import { DataTable, Page } from "@/shared/ui/page";
import { familyLabel } from "@/features/folder/folder";
import { QueryState } from "@/shared/QueryState";
import { canContributeToCatalogue, useSession } from "@/shared/session";
import { StatusBadge } from "@/features/catalogue/shared/StatusBadge";
import { Button, ButtonLink, Panel, SelectField, TextField, TextLink } from "@/shared/ui";
import { useDomainLabel } from "@/shared/domains";
import { FAMILY_ICONS, Labelled } from "@/shared/ui/icons";

const STATUSES = Object.keys(STATUS_LABELS) as TypeStatus[];
const TYPING_PAUSE_MS = 300;

const byLabel = (a: { code: string; label?: string | null }, b: typeof a) =>
  (a.label ?? a.code).localeCompare(b.label ?? b.code, "fr", { sensitivity: "base" });

/** Écran « Liste des types » : filtres reflétés dans l'URL, pagination par curseur. */
export function TypesListPage() {
  const [params, setParams] = useSearchParams();
  const filters = {
    domain: params.get("domain") ?? "",
    status: (params.get("status") ?? "") as TypeStatus | "",
    q: params.get("q") ?? "",
  };
  const session = useSession();
  const domain = useQuery({
    queryKey: ["domains"],
    queryFn: () => call(api.GET("/api/domains")),
    staleTime: 300_000,
  });
  const types = useInfiniteQuery({
    queryKey: ["types", filters],
    queryFn: ({ pageParam }) =>
      call(
        api.GET("/api/types", {
          params: {
            query: {
              ...(filters.domain && { domain: filters.domain }),
              ...(filters.status && { status: filters.status }),
              ...(filters.q.length >= 2 && { q: filters.q }),
              ...(pageParam && { cursor: pageParam }),
            },
          },
        }),
      ),
    initialPageParam: "",
    getNextPageParam: (last) => (last.hasMore ? (last.nextCursor ?? undefined) : undefined),
  });

  const domainLabel = useDomainLabel();
  const [text, setText] = useState(filters.q);
  const [appliedQuery, setAppliedQuery] = useState(filters.q);
  if (filters.q !== appliedQuery) {
    setAppliedQuery(filters.q);
    if (text.trim() !== filters.q) setText(filters.q);
  }
  const typed = text.trim();
  const queryProblem = typed.length === 1 ? "Deux caractères au moins" : undefined;

  const applyFilter = (key: "q" | "domain" | "status", value: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if (typed.length === 1 || typed === filters.q) return;
    const pause = setTimeout(() => {
      applyFilter("q", typed);
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(pause);
    };
  });

  return (
    <Page
      title="Catalogue des types"
      subtitle="Chaque type décrit ses métadonnées, sa conservation, sa sensibilité et son stockage."
      actions={
        canContributeToCatalogue(session.data) && (
          <ButtonLink to="/catalogue/types/nouveau">Nouveau type</ButtonLink>
        )
      }
    >
      <Panel className="p-4">
        <search aria-label="Filtres" className="grid items-start gap-4 md:grid-cols-[2fr_1fr_1fr]">
          <TextField
            type="search"
            label="Recherche (libellé ou code)"
            description="La liste se filtre pendant la saisie, dès deux caractères."
            maxLength={100}
            error={queryProblem}
            value={text}
            onChange={(event) => {
              setText(event.currentTarget.value);
            }}
          />
          <SelectField
            label="Parcours"
            value={filters.domain}
            onChange={(event) => {
              applyFilter("domain", event.currentTarget.value);
            }}
            options={[
              { value: "", label: "Tous" },
              ...(domain.data ?? []).map((p) => ({
                value: p.code,
                label: p.label,
              })),
            ]}
          />
          <SelectField
            label="Statut"
            value={filters.status}
            onChange={(event) => {
              applyFilter("status", event.currentTarget.value);
            }}
            options={[
              { value: "", label: "Tous" },
              ...STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
            ]}
          />
        </search>
      </Panel>
      <QueryState query={types}>
        {(data) => {
          const items = data.pages.flatMap((page) => page.items).sort(byLabel);
          if (items.length === 0) {
            return (
              <EmptyState
                title="Aucun type de document"
                description="Aucun type ne correspond à ces filtres."
              />
            );
          }
          return (
            <>
              <DataTable
                label={`${String(items.length)} type${items.length > 1 ? "s" : ""} affiché${items.length > 1 ? "s" : ""}`}
                rows={items}
                rowKey={(type) => type.code}
                columns={[
                  {
                    header: "Type",
                    cell: (type) => <TypeName code={type.code} label={type.label} />,
                  },
                  {
                    header: "Famille",
                    cell: (type) =>
                      type.family ? (
                        <Labelled icons={FAMILY_ICONS} code={type.family}>
                          {familyLabel(type.family)}
                        </Labelled>
                      ) : (
                        "—"
                      ),
                  },
                  { header: "Parcours", cell: (type) => domainLabel(type.ownerDomain) },
                  {
                    header: "Dernière version",
                    cell: (type) => (
                      <span className="flex items-center gap-2">
                        <span className="text-gray-700">v{type.latest.version}</span>
                        <StatusBadge status={type.latest.status} />
                      </span>
                    ),
                  },
                ]}
                mobile={(type) => (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <TypeName code={type.code} label={type.label} />
                      <span className="text-sm text-gray-600">
                        {type.family ? familyLabel(type.family) : "—"} ·{" "}
                        {domainLabel(type.ownerDomain)}
                      </span>
                    </div>
                    <span className="flex shrink-0 items-center gap-2">
                      v{type.latest.version}
                      <StatusBadge status={type.latest.status} />
                    </span>
                  </div>
                )}
              />
              {types.hasNextPage && (
                <Button
                  variant="secondary"
                  onClick={() => void types.fetchNextPage()}
                  loading={types.isFetchingNextPage}
                >
                  Charger plus
                </Button>
              )}
            </>
          );
        }}
      </QueryState>
    </Page>
  );
}

function TypeName({ code, label }: { code: string; label?: string | null | undefined }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <TextLink to={`/catalogue/types/${code}`} className="font-semibold">
        {label ?? code}
      </TextLink>
      <span className="font-mono text-xs text-gray-600">{code}</span>
    </div>
  );
}
