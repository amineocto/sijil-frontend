import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState, LoadingState } from "@sijil/ui-kit";
import { api, call, isApiError, type Schemas } from "@/shared/api";
import { formatDate } from "@/shared/labels";
import { DataTable, Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { canAdministerSharing, useSession } from "@/shared/session";
import {
  Button,
  Heading,
  Notice,
  Panel,
  SelectField,
  Tag,
  TextAreaField,
  TextField,
  ToggleButton,
} from "@/shared/ui";
import { useDomainLabel } from "@/shared/domains";

type Sharing = Schemas["TypeSharing"];
type Shown = "" | "SHARED" | "NOT_SHARED";

/**
 * Écran « Partage 360 » (ADR 0025) : l'administrateur du domaine choisit les types éligibles de son
 * parcours qui apparaissent dans le portefeuille client 360. Le partage n'abaisse jamais la
 * protection d'un document : la couche 3 s'applique toujours à la lecture.
 */
export function SharingPage() {
  const session = useSession();
  const domains = session.data?.domains ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const domain = chosen ?? domains[0];
  const domainLabel = useDomainLabel();

  if (session.isPending) return <LoadingState />;
  if (!canAdministerSharing(session.data) || domain === undefined) {
    return (
      <Page title="Partage 360">
        <EmptyState
          title="Partage réservé à l'administration du domaine"
          description="Votre profil ne permet pas de régler le partage dans le portefeuille client."
        />
      </Page>
    );
  }
  return (
    <Page
      title="Partage dans le portefeuille client 360"
      subtitle="Un type partagé apparaît dans le 360 pour les documents actifs rattachés à un client ; chaque lecteur reste soumis à ses droits sur la sensibilité du document."
    >
      {domains.length > 1 && (
        <div className="max-w-xs">
          <SelectField
            label="Parcours"
            options={domains.map((p) => ({ value: p, label: domainLabel(p) }))}
            value={domain}
            onChange={(e) => {
              setChosen(e.currentTarget.value);
            }}
          />
        </div>
      )}
      <SharingList key={domain} domain={domain} domainLabel={domainLabel(domain)} />
    </Page>
  );
}

function SharingList({ domain, domainLabel }: { domain: string; domainLabel: string }) {
  const [selected, setSelected] = useState<Sharing | null>(null);
  const [shown, setShown] = useState<Shown>("");
  const [text, setText] = useState("");
  const [done, setDone] = useState<Sharing | null>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const sharing = useQuery({
    queryKey: ["sharing", domain],
    queryFn: () => call(api.GET("/api/domains/{domain}/sharing", { params: { path: { domain } } })),
  });
  // Libellés lus dans le catalogue ; sans eux, le code suffit.
  const types = useQuery({
    queryKey: ["types", { domain }],
    queryFn: () => call(api.GET("/api/types", { params: { query: { domain } } })),
  });
  const labels = new Map((types.data?.items ?? []).map((t) => [t.code, t.label]));
  const nameOf = (s: Sharing) => labels.get(s.typeCode) ?? s.typeCode;
  const query = text.trim().toLowerCase();
  const visible = (s: Sharing) =>
    (shown === "" || s.shared === (shown === "SHARED")) &&
    (query === "" ||
      nameOf(s).toLowerCase().includes(query) ||
      s.typeCode.toLowerCase().includes(query));
  useEffect(() => {
    if (done) doneRef.current?.scrollIntoView({ block: "nearest" });
  }, [done]);
  const decided = (s: Sharing) =>
    s.decidedBy ? `${s.decidedBy}${s.decidedAt ? `, le ${formatDate(s.decidedAt)}` : ""}` : "—";
  const action = (s: Sharing) => (
    <ToggleButton
      label={`Partage de ${nameOf(s)}`}
      checked={selected?.typeCode === s.typeCode ? !s.shared : s.shared}
      onToggle={() => {
        setDone(null);
        setSelected(selected?.typeCode === s.typeCode ? null : s);
      }}
    />
  );
  const name = (s: Sharing) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-semibold">{nameOf(s)}</span>
      <span className="font-mono text-xs text-gray-600">{s.typeCode}</span>
    </div>
  );
  return (
    <QueryState query={sharing}>
      {({ items }) => {
        const rows = items
          .filter(visible)
          .sort((a, b) => nameOf(a).localeCompare(nameOf(b), "fr", { sensitivity: "base" }));
        return items.length === 0 ? (
          <EmptyState
            title="Aucun type éligible"
            description="Le catalogue ne déclare aucun type éligible au portefeuille client."
          />
        ) : (
          <div className="flex flex-col gap-4">
            {done && (
              <div ref={doneRef}>
                <Notice tone="success" role="status" title="Partage enregistré">
                  {nameOf(done)} est {done.shared ? "partagé" : "retiré du partage"} dans le
                  parcours {domainLabel}.
                </Notice>
              </div>
            )}
            <DataTable
              label={`Partage des types du parcours ${domainLabel}`}
              rows={rows}
              rowKey={(s) => s.typeCode}
              toolbar={
                <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
                  <TextField
                    type="search"
                    label="Rechercher un type"
                    placeholder="Libellé ou code"
                    value={text}
                    onChange={(e) => {
                      setText(e.currentTarget.value);
                    }}
                  />
                  <SelectField
                    label="Afficher"
                    options={[
                      { value: "", label: "Tous les types" },
                      { value: "SHARED", label: "Partagés" },
                      { value: "NOT_SHARED", label: "Non partagés" },
                    ]}
                    value={shown}
                    onChange={(e) => {
                      setShown(e.currentTarget.value as Shown);
                    }}
                  />
                </div>
              }
              footer={
                rows.length === 0 ? (
                  <EmptyState
                    title="Aucun type"
                    description="Aucun type éligible ne correspond à ces filtres."
                  />
                ) : undefined
              }
              columns={[
                { header: "Type", cell: name },
                {
                  header: "État",
                  cell: (s) =>
                    s.shared ? <Tag variant="success">Partagé</Tag> : <Tag>Non partagé</Tag>,
                },
                { header: "Décidé par", cell: (s) => decided(s) },
                { header: "Motif", cell: (s) => s.reason ?? "—", className: "max-xl:hidden" },
                { header: "Partagé", align: "end", cell: action },
              ]}
              mobile={(s) => (
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    {name(s)}
                    {action(s)}
                  </div>
                  <span className="text-sm text-gray-600">
                    {s.shared ? "Partagé" : "Non partagé"} · {decided(s)}
                  </span>
                </div>
              )}
            />
            {selected && (
              <Decision
                key={selected.typeCode}
                domain={domain}
                name={nameOf(selected)}
                current={selected}
                onCancel={() => {
                  setSelected(null);
                }}
                onDone={(saved) => {
                  setSelected(null);
                  setDone(saved);
                }}
              />
            )}
          </div>
        );
      }}
    </QueryState>
  );
}

function Decision({
  domain,
  name,
  current,
  onCancel,
  onDone,
}: {
  domain: string;
  name: string;
  current: Sharing;
  onCancel: () => void;
  onDone: (saved: Sharing) => void;
}) {
  const client = useQueryClient();
  const [reason, setReason] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  // Le formulaire s'ouvre sous la liste : il est amené à l'écran, le motif prêt à saisir.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
    panel.current?.querySelector("textarea")?.focus();
  }, []);
  const shared = !current.shared;
  const decide = useMutation({
    mutationFn: () =>
      call(
        api.PUT("/api/domains/{domain}/sharing/{code}", {
          params: { path: { domain, code: current.typeCode } },
          body: { shared, ...(reason.trim() ? { reason: reason.trim() } : {}) },
        }),
      ),
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: ["sharing", domain] });
      onDone(saved);
    },
  });
  return (
    <div ref={panel}>
      <Panel>
        <form
          aria-label={`Décision de partage pour ${name}`}
          className="flex max-w-xl flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            decide.mutate();
          }}
        >
          <Heading level={3}>
            {shared ? "Partager" : "Ne plus partager"} {name}
          </Heading>
          <TextAreaField
            label="Motif (facultatif)"
            description="Enregistré avec la décision."
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setReason(e.currentTarget.value);
            }}
          />
          {decide.error && (
            <Notice tone="danger" role="alert" title="Décision refusée">
              {isApiError(decide.error) ? decide.error.message : "Une erreur est survenue."}
            </Notice>
          )}
          <div className="flex gap-3">
            <Button type="submit" loading={decide.isPending}>
              Confirmer
            </Button>
            <Button variant="ghost" onClick={onCancel}>
              Annuler
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
