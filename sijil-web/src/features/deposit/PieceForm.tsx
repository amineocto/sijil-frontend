import { useState } from "react";
import { CHANNEL_LABELS } from "@/shared/labels";
import { fieldsOf } from "@/shared/metadata";
import { MetadataFields } from "@/shared/MetadataFields";
import { QueryState } from "@/shared/QueryState";
import { isVipDomainMember, useSession } from "@/shared/session";
import { usePublishedTypes } from "@/shared/typeQueries";
import type { PublishedType } from "@/shared/types";
import { CheckboxField, SelectField, TextField } from "@/shared/ui";
import { EmptyState } from "@/shared/ui/states";
import { channelsOf } from "@/shared/deposit";
import { withValues, type Piece, type Reading } from "@/features/deposit/batch";
import { matchingTypes, typeOptions } from "@/features/deposit/typeOptions";

type Errors = Record<string, string[]>;

const READING_NOTES: Record<Exclude<Reading, "read">, string> = {
  reading: "Lecture du fichier en cours…",
  nothing: "Rien n'a pu être lu sur ce fichier : complétez à la main.",
  failed: "Lecture indisponible : complétez à la main.",
};

function ReadingNote({ piece }: { piece: Piece }) {
  if (piece.prefilled?.length) {
    return (
      <p role="status" className="rounded-md bg-yellow-50 px-3 py-2 text-sm text-gray-900">
        Lu automatiquement sur le fichier : vérifiez avant de déposer
      </p>
    );
  }
  if (!piece.reading || piece.reading === "read") return null;
  return (
    <p role="status" className="text-sm text-gray-700">
      {READING_NOTES[piece.reading]}
    </p>
  );
}

function TypeChoice({
  code,
  error,
  onType,
}: {
  code: string | null;
  error: string | undefined;
  onType: (code: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const types = usePublishedTypes();
  return (
    <QueryState query={types}>
      {(items) =>
        items.length === 0 ? (
          <EmptyState
            title="Aucun type de document disponible"
            description="Le catalogue ne propose encore aucun type en vigueur : un type devient déposable une fois approuvé en revue."
          />
        ) : (
          <div className="grid gap-4">
            <TextField
              type="search"
              label="Chercher un type"
              description="Par libellé ou par famille."
              value={search}
              onChange={(e) => {
                setSearch(e.currentTarget.value);
              }}
            />
            <SelectField
              label="Type de document"
              required
              placeholder="Choisir un type de document"
              error={error}
              options={typeOptions(
                matchingTypes(items, search).concat(
                  items.filter((t) => t.code === code && !matchingTypes(items, search).includes(t)),
                ),
              )}
              value={code ?? ""}
              onChange={(e) => {
                onType(e.currentTarget.value || null);
              }}
            />
          </div>
        )
      }
    </QueryState>
  );
}

export function PieceForm({
  piece,
  type,
  errors,
  onChange,
  onType,
}: {
  piece: Piece;
  type: PublishedType | undefined;
  errors: Errors;
  onChange: (patch: Partial<Piece>) => void;
  onType: (code: string | null) => void;
}) {
  const vipMember = isVipDomainMember(useSession().data);
  const channels = type ? channelsOf(type) : [];
  return (
    <div className="flex flex-col gap-5">
      <TypeChoice code={piece.code} error={errors["documentType"]?.join(", ")} onType={onType} />
      {errors["file"] && (
        <p className="text-sm font-medium text-red-700">Fichier : {errors["file"].join(", ")}</p>
      )}
      {type && channels.length > 1 && (
        <SelectField
          label="Canal de réception"
          options={channels.map((c) => ({ value: c, label: CHANNEL_LABELS[c] ?? c }))}
          value={piece.channel}
          error={errors["channel"]?.join(", ")}
          onChange={(e) => {
            onChange({ channel: e.currentTarget.value, upload: undefined });
          }}
        />
      )}
      {type && <ReadingNote piece={piece} />}
      {type && (
        <MetadataFields
          fields={fieldsOf(type.definition.metadataSchema)}
          values={piece.values}
          errors={errors}
          prefilled={new Set(piece.prefilled)}
          onChange={(values) => {
            const next = withValues(piece, values);
            onChange({ values, serverErrors: undefined, prefilled: next.prefilled });
          }}
        />
      )}
      {type && vipMember && (
        <div className="flex flex-col gap-1">
          <CheckboxField
            label="Document VIP"
            aria-describedby="vip-de-la-piece"
            checked={piece.vip}
            onChange={(e) => {
              onChange({ vip: e.currentTarget.checked });
            }}
          />
          <p id="vip-de-la-piece" className="text-sm text-gray-600">
            Un document VIP est lisible seulement par le parcours VIP, même pas par le parcours qui
            le dépose.
          </p>
        </div>
      )}
    </div>
  );
}
