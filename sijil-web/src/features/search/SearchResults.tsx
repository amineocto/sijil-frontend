import { Link } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { folderPath } from "@/features/folder/paths";
import { formatDate, PARTY_TYPE_LABELS, SENSITIVITY_LABELS } from "@/shared/labels";
import type { FullTextItem, FullTextPage } from "@/shared/types";
import { Button, Notice, Table, Tag, Td, TextLink, Th, type TagVariant } from "@/shared/ui";
import { CodeIcon, SENSITIVITY_ICONS, TypeIcon } from "@/shared/ui/icons";
import { PartyAvatar } from "@/shared/ui/PartyAvatar";

type Party = NonNullable<FullTextItem["parties"]>[number];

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
            <li key={`${p.kind}-${p.externalId}`}>
              <FolderShortcut party={p} />
            </li>
          ))}
        </ul>
      )}
      <Table aria-label="Documents trouvés en plein texte">
        <thead>
          <tr>
            <Th scope="col">Document</Th>
            <Th scope="col">Dossier</Th>
            <Th scope="col">Statut</Th>
            <Th scope="col" className="max-md:hidden">
              Confidentialité
            </Th>
            <Th scope="col" className="max-md:hidden">
              Déposé le
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id} className="hover:bg-gray-50">
              <Td>
                <span className="flex items-center gap-3">
                  <span
                    data-type-icon={d.type.code}
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700"
                  >
                    <TypeIcon code={d.type.code} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    {d.source.sijilId ? (
                      <TextLink to={`/documents/${d.source.sijilId}`}>{d.type.label}</TextLink>
                    ) : (
                      d.type.label
                    )}
                    {d.version !== undefined && (
                      <span className="text-xs text-gray-600">Version {d.version}</span>
                    )}
                  </span>
                </span>
              </Td>
              <Td>
                <HolderFolder parties={d.parties} />
              </Td>
              <Td>
                <StatusTag item={d} />
              </Td>
              <Td className="max-md:hidden">
                <span className="inline-flex items-center gap-1.5 text-sm text-gray-700">
                  <CodeIcon icons={SENSITIVITY_ICONS} code={d.sensitivity} />
                  {SENSITIVITY_LABELS[d.sensitivity] ?? d.sensitivity}
                </span>
              </Td>
              <Td className="max-md:hidden">{formatDate(d.createdAt)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {moreFailed && (
        <Notice tone="danger" role="alert" title="Résultats suivants indisponibles">
          Les résultats suivants n&apos;ont pas pu être chargés ; ceux affichés restent valables.
        </Notice>
      )}
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={onMore}>
            {moreFailed ? "Réessayer" : "Résultats suivants"}
          </Button>
        </div>
      )}
    </div>
  );
}

function countLabel(count: number, atLeast: boolean): string {
  const documents = `${String(count)} document${count > 1 ? "s" : ""}`;
  return atLeast ? `Au moins ${documents}` : documents;
}

function partyName(party: Party): string {
  return `${PARTY_TYPE_LABELS[party.kind] ?? party.kind} ${party.externalId}`;
}

function matchingParties(items: FullTextItem[], text: string): Party[] {
  const needle = text.trim().toLowerCase();
  const found = new Map<string, Party>();
  for (const party of items.flatMap((d) => d.parties ?? [])) {
    if (party.externalId.toLowerCase() === needle)
      found.set(`${party.kind}:${party.externalId}`, party);
  }
  return [...found.values()];
}

function FolderShortcut({ party }: { party: Party }) {
  return (
    <Link
      to={folderPath(party.kind, party.externalId)}
      className="flex items-center gap-3 rounded-xl border border-orange-200 bg-white p-4 shadow-xs transition-all hover:border-orange-400 hover:shadow-md focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:outline-none"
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
  const status = item.status ? STATUS[item.status] : undefined;
  if (!status) return <span className="text-gray-600">—</span>;
  return <Tag variant={status.variant}>{status.label(item)}</Tag>;
}

function HolderFolder({ parties }: { parties: FullTextItem["parties"] }) {
  const holder = parties?.find((p) => p.role === "HOLDER") ?? parties?.[0];
  if (!holder) return null;
  return <TextLink to={folderPath(holder.kind, holder.externalId)}>{partyName(holder)}</TextLink>;
}
