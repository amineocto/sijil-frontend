import { Link, useNavigate } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { folderPath } from "@/shared/paths";
import { formatDate, PARTY_TYPE_LABELS, SENSITIVITY_LABELS } from "@/shared/labels";
import type { FullTextItem, FullTextPage } from "@/shared/types";
import { Tag, TextLink, type TagVariant } from "@/shared/ui";
import { DataTable } from "@/shared/ui/page";
import { CodeIcon, SENSITIVITY_ICONS, TypeIcon } from "@/shared/ui/icons";
import { PartyAvatar } from "@/shared/ui/PartyAvatar";
import { FOCUS_RING } from "@/shared/ui/focus";
import { LoadMore } from "@/shared/ui";

type Party = FullTextItem["parties"][number];

interface SearchResultsProps {
  text: string;
  pages: FullTextPage[];
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  onMore: () => void;
}

export function SearchResults({
  text,
  pages,
  hasMore,
  loadingMore,
  moreFailed,
  onMore,
}: SearchResultsProps) {
  const navigate = useNavigate();
  const items = pages.flatMap((page) => page.items);
  const folders = matchingParties(items, text);
  if (items.length === 0) {
    return (
      <EmptyState
        title="Aucun document"
        description="Aucun document lisible avec vos droits ne correspond à cette recherche."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          {countLabel(
            pages[0]?.page.total ?? items.length,
            hasMore && pages[0]?.page.total === undefined,
          )}{" "}
          pour « {text} »
        </h2>
        <p className="text-sm text-gray-600">Les documents les plus pertinents d&apos;abord.</p>
      </div>
      {folders.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {folders.map((p) => (
            <li key={`${p.kind}-${p.id}`}>
              <FolderShortcut party={p} />
            </li>
          ))}
        </ul>
      )}
      <DataTable
        label="Documents trouvés en plein texte"
        rows={items}
        rowKey={(d) => d.id}
        rowAction={(d) => {
          const id = d.source.sijilId;
          return id
            ? () => {
                void navigate(`/documents/${id}`);
              }
            : undefined;
        }}
        columns={[
          { header: "Document", cell: (d) => <DocumentCell item={d} /> },
          { header: "Dossier", cell: (d) => <HolderFolder parties={d.parties} /> },
          { header: "Statut", cell: (d) => <StatusTag item={d} /> },
          { header: "Confidentialité", cell: (d) => <Sensitivity item={d} /> },
          { header: "Déposé le", cell: (d) => formatDate(d.createdAt) },
        ]}
        mobile={(d) => (
          <div className="flex flex-col gap-2">
            <DocumentCell item={d} />
            <HolderFolder parties={d.parties} />
            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
              <StatusTag item={d} />
              <Sensitivity item={d} />
              <span>Déposé le {formatDate(d.createdAt)}</span>
            </div>
          </div>
        )}
      />
      <LoadMore more={hasMore} loading={loadingMore} failed={moreFailed} onMore={onMore} />
    </div>
  );
}

function DocumentCell({ item: d }: { item: FullTextItem }) {
  const type = d.documentType;
  return (
    <span className="flex items-center gap-3">
      <span
        data-type-icon={type.code}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700"
      >
        <TypeIcon code={type.code} />
      </span>
      <span className="flex min-w-0 flex-col">
        {d.source.sijilId ? (
          <TextLink to={`/documents/${d.source.sijilId}`}>{type.label}</TextLink>
        ) : (
          type.label
        )}
        <span className="text-xs text-gray-600">Version {d.version}</span>
      </span>
    </span>
  );
}

function Sensitivity({ item: d }: { item: FullTextItem }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-gray-700">
      <CodeIcon icons={SENSITIVITY_ICONS} code={d.sensitivity} />
      {SENSITIVITY_LABELS[d.sensitivity] ?? d.sensitivity}
    </span>
  );
}

function countLabel(count: number, atLeast: boolean): string {
  const documents = `${String(count)} document${count > 1 ? "s" : ""}`;
  return atLeast ? `Au moins ${documents}` : documents;
}

function partyName(party: Party): string {
  return `${PARTY_TYPE_LABELS[party.kind] ?? party.kind} ${party.id}`;
}

function matchingParties(items: FullTextItem[], text: string): Party[] {
  const needle = text.trim().toLowerCase();
  const found = new Map<string, Party>();
  for (const party of items.flatMap((d) => d.parties)) {
    const id = party.id;
    if (id.toLowerCase() === needle) found.set(`${party.kind}:${id}`, party);
  }
  return [...found.values()];
}

function FolderShortcut({ party }: { party: Party }) {
  return (
    <Link
      to={folderPath(party.kind, party.id)}
      className={`flex items-center gap-3 rounded-xl border border-orange-200 bg-white p-4 shadow-xs transition-all hover:border-orange-400 hover:shadow-md ${FOCUS_RING}`}
    >
      <PartyAvatar type={party.kind} size="md" />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm text-gray-600">Ouvrir le dossier</span>{" "}
        <span className="truncate font-semibold text-gray-900">{partyName(party)}</span>
      </span>
    </Link>
  );
}

const STATUS: Record<string, { variant: TagVariant; label: (item: FullTextItem) => string }> = {
  VALID: {
    variant: "success",
    label: (item) => (item.expiresAt ? `Valide jusqu'au ${formatDate(item.expiresAt)}` : "Valide"),
  },
  EXPIRED: { variant: "danger", label: () => "Expirée" },
  TO_VERIFY: { variant: "warning", label: () => "Type à vérifier" },
  REJECTED: { variant: "danger", label: () => "Rejetée" },
};

function StatusTag({ item }: { item: FullTextItem }) {
  const status = STATUS[item.validityStatus];
  if (!status) return <span className="text-gray-600">—</span>;
  return <Tag variant={status.variant}>{status.label(item)}</Tag>;
}

function HolderFolder({ parties }: { parties: FullTextItem["parties"] }) {
  const holder = parties.find((p) => p.role === "HOLDER") ?? parties[0];
  if (!holder) return null;
  return <TextLink to={folderPath(holder.kind, holder.id)}>{partyName(holder)}</TextLink>;
}
