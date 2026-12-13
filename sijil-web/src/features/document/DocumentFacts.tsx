import { folderPath, isFolderKind } from "@/shared/paths";
import { useDomainLabel } from "@/shared/domains";
import { formatDate, formatSize, PARTY_ROLE_LABELS, PARTY_TYPE_LABELS } from "@/shared/labels";
import type { DocumentView, Party } from "@/shared/types";
import { Tag, TextLink } from "@/shared/ui";
import { KeyValues, Section } from "@/shared/ui/page";
import { formatLabel } from "@/shared/validation";

function kindOf(party: Party): string {
  return party.kind ?? "";
}

export function partyName(party: Party): string {
  const kind = kindOf(party);
  return `${PARTY_TYPE_LABELS[kind] ?? kind} ${party.id}`;
}

export function holderOf(document: DocumentView): Party | undefined {
  return document.parties.find((p) => p.role === "HOLDER") ?? document.parties[0];
}

export function PartyLink({ party }: { party: Party }) {
  const kind = kindOf(party);
  if (!isFolderKind(kind)) return <span>{partyName(party)}</span>;
  return <TextLink to={folderPath(kind, party.id)}>{partyName(party)}</TextLink>;
}

export function DocumentParties({ document }: { document: DocumentView }) {
  return (
    <Section title="Parties">
      <ul className="flex flex-col gap-2 text-sm text-gray-900">
        {document.parties.map((p) => (
          <li
            key={`${kindOf(p)}-${p.id}-${p.role}`}
            className="flex items-center justify-between gap-3"
          >
            <PartyLink party={p} />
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
            `${document.documentTypeRef.label}, version ${String(document.typeVersion)} du type`,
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
              ["Code du type", document.documentTypeRef.code],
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
