import { useMemo, useState } from "react";
import {
  FAMILY_LABELS,
  familyLabel,
  typeLabel,
  validity,
  type TypeInfo,
  type Validity,
} from "@/features/dossier/dossier";
import { formatDate, SENSITIVITY_LABELS, statusLabel } from "@/shared/labels";
import { useSession } from "@/shared/session";
import { Thumbnail } from "@/shared/Thumbnail";
import type { DocumentView } from "@/shared/types";
import { SelectField, Tag, TextField, type TagVariant } from "@/shared/ui";
import {
  CodeIcon,
  DocumentIcon,
  FAMILY_ICONS,
  LIFECYCLE_ICONS,
  Labelled,
  SENSITIVITY_ICONS,
} from "@/shared/ui/icons";
import { DataTable } from "@/shared/ui/page";

const VALIDITY_FILTERS = [
  { value: "VALIDE", label: "Valides" },
  { value: "BIENTOT", label: "À renouveler (30 jours)" },
  { value: "EXPIREE", label: "Expirées" },
  { value: "SANS_ECHEANCE", label: "Sans échéance" },
];

export function Pieces({
  documents,
  types,
  onOpen,
}: {
  documents: DocumentView[];
  types: Record<string, TypeInfo>;
  onOpen: (id: string) => void;
}) {
  const session = useSession();
  const [text, setText] = useState("");
  const [family, setFamily] = useState("");
  const [state, setState] = useState("");
  const today = useMemo(() => new Date(), []);
  const familyOf = (d: DocumentView) => types[d.documentType]?.family ?? "AUTRES";
  const families = [...new Set(documents.map(familyOf))];
  const rows = documents
    .filter((d) => !family || familyOf(d) === family)
    .filter((d) => !state || validity(d, today).state === state)
    .filter((d) => {
      const needle = text.trim().toLowerCase();
      return (
        !needle ||
        typeLabel(d.documentType, types).toLowerCase().includes(needle) ||
        d.documentType.toLowerCase().includes(needle)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const otherParcours = (d: DocumentView) =>
    session.data !== undefined && !session.data.parcours.includes(d.parcours);
  const open = (d: DocumentView) => (
    <button
      type="button"
      onClick={() => {
        onOpen(d.id);
      }}
      className="text-start font-semibold text-gray-900 hover:text-orange-700 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {typeLabel(d.documentType, types)}
    </button>
  );

  return (
    <DataTable
      label="Pièces"
      rows={rows}
      rowKey={(d) => d.id}
      toolbar={
        <div className="grid gap-3 sm:grid-cols-3 lg:flex lg:items-center">
          <div className="sm:col-span-3 lg:w-80">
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
          <div className="lg:w-52">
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
          <div className="lg:w-56">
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
          <p className="text-sm text-gray-600 lg:ms-auto" role="status">
            {rows.length} sur {documents.length}
          </p>
        </div>
      }
      columns={[
        {
          header: "Document",
          cell: (d) => (
            <div className="flex items-center gap-3">
              <Miniature document={d} label={typeLabel(d.documentType, types)} />
              <div className="flex min-w-0 flex-col gap-0.5">
                {open(d)}
                <span className="text-xs text-gray-600">
                  {d.documentType} · v{d.currentVersion}
                </span>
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
          header: "État",
          cell: (d) => <States document={d} otherParcours={otherParcours(d)} />,
        },
        { header: "Validité", cell: (d) => <ValidityTag validity={validity(d, today)} /> },
      ]}
      mobile={(d) => (
        <div className="flex gap-3">
          <Miniature document={d} label={typeLabel(d.documentType, types)} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {open(d)}
            <span className="text-sm text-gray-600">
              {familyLabel(familyOf(d))} · déposé le {formatDate(d.createdAt)}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <ValidityTag validity={validity(d, today)} />
              <States document={d} otherParcours={otherParcours(d)} />
            </div>
          </div>
        </div>
      )}
    />
  );
}

function Miniature({ document, label }: { document: DocumentView; label: string }) {
  return (
    <span className="relative flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50 text-gray-500 [&>img]:absolute [&>img]:inset-0 [&>img]:size-full [&>img]:bg-white [&>img]:object-cover">
      <DocumentIcon />
      <Thumbnail id={document.id} label={label} />
    </span>
  );
}

function States({ document, otherParcours }: { document: DocumentView; otherParcours: boolean }) {
  const tags = [
    document.status !== "ACTIF" && (
      <Tag key="s" variant="info">
        <CodeIcon icons={LIFECYCLE_ICONS} code={document.status} />
        {statusLabel(document.status)}
      </Tag>
    ),
    document.verification && (
      <Tag key="v" variant="warning">
        Type à vérifier
      </Tag>
    ),
    otherParcours && <Tag key="p">Autre parcours</Tag>,
    document.sensitivity !== "STANDARD" && (
      <Tag key="n">
        <CodeIcon icons={SENSITIVITY_ICONS} code={document.sensitivity} />
        {SENSITIVITY_LABELS[document.sensitivity]}
      </Tag>
    ),
  ].filter(Boolean);
  return tags.length > 0 ? (
    <span className="flex flex-wrap gap-1.5">{tags}</span>
  ) : (
    <span className="text-gray-600">—</span>
  );
}

const VALIDITY: Record<Validity["state"], { variant: TagVariant; text: (v: Validity) => string }> =
  {
    VALIDE: { variant: "success", text: (v) => `Valide jusqu'au ${until(v)}` },
    BIENTOT: {
      variant: "warning",
      text: (v) => (v.state === "BIENTOT" ? `Expire dans ${String(v.days)} j` : ""),
    },
    EXPIREE: { variant: "danger", text: (v) => `Expirée le ${until(v)}` },
    SANS_ECHEANCE: { variant: "default", text: () => "Sans échéance" },
  };

function until(v: Validity): string {
  return "until" in v ? formatDate(v.until) : "";
}

function ValidityTag({ validity: v }: { validity: Validity }) {
  return <Tag variant={VALIDITY[v.state].variant}>{VALIDITY[v.state].text(v)}</Tag>;
}
