import { folderPath, isFolderKind } from "@/shared/paths";
import { useDomainLabel } from "@/shared/domains";
import { formatDate, formatSize, PARTY_ROLE_LABELS, PARTY_TYPE_LABELS } from "@/shared/labels";
import type { DocumentView, Party } from "@/shared/types";
import { Tag, TextLink } from "@/shared/ui";
import { KeyValues, Section } from "@/shared/ui/page";
import { formatLabel } from "@/shared/validation";

export function partyName(party: Party): string {
  return `${PARTY_TYPE_LABELS[party.kind] ?? party.kind} ${party.id}`;
}

export function holderOf(document: DocumentView): Party | undefined {
  return document.parties.find((p) => p.role === "HOLDER") ?? document.parties[0];
}

export function PartyLink({ party, stretched = false }: { party: Party; stretched?: boolean }) {
  const { kind } = party;
  if (!isFolderKind(kind)) return <span>{partyName(party)}</span>;
  return (
    <TextLink
      to={folderPath(kind, party.id)}
      className={stretched ? "after:absolute after:inset-0 after:rounded-md" : undefined}
    >
      {partyName(party)}
    </TextLink>
  );
}

export function DocumentParties({ document }: { document: DocumentView }) {
  return (
    <Section title="Parties">
      <ul className="flex flex-col gap-1 text-sm text-gray-900">
        {document.parties.map((p) => (
          <li
            key={`${p.kind}-${p.id}-${p.role}`}
            className="relative -mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-1 hover:bg-orange-25"
          >
            <PartyLink party={p} stretched />
            <Tag>{PARTY_ROLE_LABELS[p.role] ?? p.role}</Tag>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function DocumentRecord({ document }: { document: DocumentView }) {
  const domainLabel = useDomainLabel();
  return (
    <Section title="Conservation et traçabilité">
      <KeyValues
        items={[
          [
            "Type",
            `${document.documentType.label}, version ${String(document.typeVersion)} du type`,
          ],
          ["Parcours", domainLabel(document.domain)],
          ["Déposé le", formatDate(document.createdAt)],
          ["Version du fichier", String(document.currentVersion)],
        ]}
      />
      <details className="mt-4 border-t border-gray-100 pt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-gray-700 hover:text-orange-700">
          Détails techniques
        </summary>
        <div className="mt-3">
          <KeyValues
            items={[
              ["Code du type", document.documentType.code],
              [
                "Format",
                `${formatLabel(document.content.mediaType)}, ${formatSize(document.content.size)}`,
              ],
              [
                "Code d'intégrité",
                <code key="h" className="text-xs break-all">
                  {document.content.sha256.slice(0, 12)}…
                </code>,
              ],
            ]}
          />
        </div>
      </details>
    </Section>
  );
}
