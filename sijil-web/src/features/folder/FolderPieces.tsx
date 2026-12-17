import { useEffect, useMemo, useState } from "react";
import {
  FAMILY_LABELS,
  familyLabel,
  typeLabel,
  validity,
  type TypeInfo,
  type Validity,
} from "@/shared/documentTypes";
import { formatDate, SENSITIVITY_LABELS } from "@/shared/labels";
import { documentReference } from "@/shared/reference";
import { useSession } from "@/shared/session";
import type { DocumentView } from "@/shared/types";
import { SelectField, Tag, TextField, type TagVariant } from "@/shared/ui";
import { CodeIcon, TypeIcon, FAMILY_ICONS, Labelled, SENSITIVITY_ICONS } from "@/shared/ui/icons";
import { DataTable } from "@/shared/ui/page";
import { DocumentStateTag } from "@/shared/ui/stateTags";
import { FOCUS_RING } from "@/shared/ui/focus";

const VALIDITY_FILTERS = [
  { value: "VALID", label: "Valides" },
  { value: "SOON", label: "À renouveler (30 jours)" },
  { value: "EXPIRED", label: "Expirées" },
  { value: "NO_END_DATE", label: "Sans échéance" },
];

export function Pieces({
  documents,
  types,
  onOpen,
  current,
  onOrder,
  compact = false,
}: {
  documents: DocumentView[];
  types: Record<string, TypeInfo>;
  onOpen: (id: string) => void;
  current?: string | null;
  onOrder?: (ids: string[]) => void;
  compact?: boolean;
}) {
  const wideBar = (classes: string) => (compact ? "" : classes);
  const session = useSession();
  const [text, setText] = useState("");
  const [family, setFamily] = useState("");
  const [state, setState] = useState("");
  const today = useMemo(() => new Date(), []);
  const familyOf = (d: DocumentView) => types[d.documentType.code]?.family ?? "AUTRES";
  const families = [...new Set(documents.map(familyOf))];
  const rows = documents
    .filter((d) => !family || familyOf(d) === family)
    .filter((d) => !state || validity(d, today).state === state)
    .filter((d) => {
      const needle = text.trim().toLowerCase();
      return (
        !needle ||
        d.documentType.label.toLowerCase().includes(needle) ||
        d.documentType.code.toLowerCase().includes(needle) ||
        (documentReference(d.metadata)?.toLowerCase().includes(needle) ?? false)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const order = rows.map((d) => d.id).join(" ");
  useEffect(() => {
    onOrder?.(order ? order.split(" ") : []);
  }, [order, onOrder]);
  const otherDomain = (d: DocumentView) =>
    session.data !== undefined && !session.data.domains.includes(d.domain);
  const open = (d: DocumentView) => (
    <button
      type="button"
      onClick={() => {
        onOpen(d.id);
      }}
      className={`rounded-sm text-start font-semibold text-gray-900 hover:text-orange-700 hover:underline ${FOCUS_RING}`}
    >
      {d.documentType.label}
    </button>
  );

  return (
    <DataTable
      label="Pièces"
      rows={rows}
      rowKey={(d) => d.id}
      rowAction={(d) => () => {
        onOpen(d.id);
      }}
      rowCurrent={(d) => d.id === current}
      compact={compact}
      toolbar={
        <div className={`grid grid-cols-2 gap-3 ${wideBar("lg:flex lg:items-center")}`}>
          <div className={`col-span-2 ${wideBar("lg:w-80")}`}>
            <TextField
              label="Rechercher une pièce"
              hideLabel
              type="search"
              placeholder="Rechercher une pièce"
              value={text}
              onChange={(e) => {
                setText(e.currentTarget.value);
              }}
            />
          </div>
          <div className={wideBar("lg:w-52")}>
            <SelectField
              label="Famille"
              hideLabel
              placeholder="Toutes les familles"
              options={families
                .sort(
                  (a, b) =>
                    Object.keys(FAMILY_LABELS).indexOf(a) - Object.keys(FAMILY_LABELS).indexOf(b),
                )
                .map((f) => ({ value: f, label: familyLabel(f) }))}
              value={family}
              onChange={(e) => {
                setFamily(e.currentTarget.value);
              }}
            />
          </div>
          <div className={wideBar("lg:w-56")}>
            <SelectField
              label="Validité"
              hideLabel
              placeholder="Toute validité"
              options={VALIDITY_FILTERS}
              value={state}
              onChange={(e) => {
                setState(e.currentTarget.value);
              }}
            />
          </div>
          <p className={`col-span-2 text-sm text-gray-600 ${wideBar("lg:ms-auto")}`} role="status">
            {rows.length} sur {documents.length}
          </p>
        </div>
      }
      columns={[
        {
          header: "Document",
          cell: (d) => (
            <div className="flex items-center gap-3">
              <Miniature code={d.documentType.code} family={familyOf(d)} />
              <div className="flex min-w-0 flex-col gap-0.5">
                {open(d)}
                <span className="text-xs text-gray-600">{reference(d)}</span>
              </div>
            </div>
          ),
        },
        {
          header: "Famille",
          cell: (d) => (
            <span className="text-gray-700">
              <Labelled icons={FAMILY_ICONS} code={familyOf(d)}>
                {familyLabel(familyOf(d))}
              </Labelled>
            </span>
          ),
          className: "max-xl:hidden",
        },
        {
          header: "Déposé le",
          cell: (d) => <span className="text-gray-700">{formatDate(d.createdAt)}</span>,
        },
        {
          header: "Statut",
          cell: (d) => <States document={d} otherDomain={otherDomain(d)} types={types} />,
        },
        {
          header: "Confidentialité",
          cell: (d) => <Confidentiality document={d} />,
          className: "max-lg:hidden",
        },
        { header: "Validité", cell: (d) => <ValidityTag validity={validity(d, today)} /> },
      ]}
      mobile={(d) => (
        <div className="flex gap-3">
          <Miniature code={d.documentType.code} family={familyOf(d)} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {open(d)}
            <span className="text-sm text-gray-600">
              {reference(d)} · déposé le {formatDate(d.createdAt)}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <ValidityTag validity={validity(d, today)} />
              <States document={d} otherDomain={otherDomain(d)} types={types} />
              {d.sensitivity !== "STANDARD" && <Confidentiality document={d} />}
            </div>
          </div>
        </div>
      )}
    />
  );
}

export function Miniature({ code, family }: { code: string; family: string }) {
  return (
    <span
      data-type-icon={code}
      className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-orange-100 bg-orange-50 text-orange-700"
    >
      <TypeIcon code={code} family={family} className="size-6 shrink-0" />
    </span>
  );
}

export function typeConflict(d: DocumentView, types: Record<string, TypeInfo>): string {
  const detected = d.verification?.detectedType;
  return detected
    ? `${typeLabel(detected, types)} ou ${d.documentType.label} ?`
    : "Type non reconnu";
}

export function reference(d: DocumentView): string {
  const number = documentReference(d.metadata);
  return number
    ? `${number} · v${String(d.currentVersion)}`
    : `Version ${String(d.currentVersion)}`;
}

function States({
  document,
  otherDomain,
  types,
}: {
  document: DocumentView;
  otherDomain: boolean;
  types: Record<string, TypeInfo>;
}) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <DocumentStateTag status={document.lifecycleStatus} />
      {document.verification && <Tag variant="warning">{typeConflict(document, types)}</Tag>}
      {otherDomain && <Tag>Autre parcours</Tag>}
    </span>
  );
}

function Confidentiality({ document }: { document: DocumentView }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-gray-700">
      <CodeIcon icons={SENSITIVITY_ICONS} code={document.sensitivity} />
      {SENSITIVITY_LABELS[document.sensitivity]}
    </span>
  );
}

const VALIDITY: Record<Validity["state"], { variant: TagVariant; text: (v: Validity) => string }> =
  {
    VALID: { variant: "success", text: (v) => `Valide jusqu'au ${until(v)}` },
    SOON: {
      variant: "warning",
      text: (v) => (v.state === "SOON" ? `Expire dans ${String(v.days)} j` : ""),
    },
    EXPIRED: { variant: "danger", text: (v) => (until(v) ? `Expirée le ${until(v)}` : "Expirée") },
    REJECTED: { variant: "danger", text: () => "Rejetée" },
    NO_END_DATE: { variant: "default", text: () => "Sans échéance" },
  };

function until(v: Validity): string {
  return "until" in v && v.until ? formatDate(v.until) : "";
}

function ValidityTag({ validity: v }: { validity: Validity }) {
  return <Tag variant={VALIDITY[v.state].variant}>{VALIDITY[v.state].text(v)}</Tag>;
}
