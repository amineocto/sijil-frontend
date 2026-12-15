import { useState } from "react";
import { CHANNEL_LABELS, formatSize, PARTY_OPTIONS, PARTY_TYPE_LABELS } from "@/shared/labels";
import type { MetadataField } from "@/shared/metadata";
import { MetadataFields } from "@/shared/MetadataFields";
import { QueryState } from "@/shared/QueryState";
import type { PartyType, PublishedType } from "@/shared/types";
import { usePublishedTypes } from "@/shared/typeQueries";
import { isVipDomainMember, useSession } from "@/shared/session";
import { Button, CheckboxField, FileField, SelectField, TextField } from "@/shared/ui";
import { KeyValues } from "@/shared/ui/page";
import { EmptyState } from "@/shared/ui/states";
import { formatLabel } from "@/shared/validation";
import { HOLDER_FIELD, type DepositInput, type StepId } from "@/features/deposit/depositSteps";
import { matchingTypes, typeOptions } from "@/features/deposit/typeOptions";

type Errors = Record<string, string[]>;
type Change = (patch: Partial<DepositInput>) => void;

export function TypeStep({
  input,
  change,
  errors,
}: {
  input: DepositInput;
  change: Change;
  errors: Errors;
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
          <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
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
              error={errors["documentType"]?.join(", ")}
              options={typeOptions(
                matchingTypes(items, search).concat(
                  items.filter(
                    (t) => t.code === input.code && !matchingTypes(items, search).includes(t),
                  ),
                ),
              )}
              value={input.code ?? ""}
              onChange={(e) => {
                change({ code: e.currentTarget.value || null });
              }}
            />
          </div>
        )
      }
    </QueryState>
  );
}

export function FileStep({
  type,
  channels,
  channel,
  change,
  file,
  onFile,
  errors,
}: {
  type: PublishedType;
  channels: string[];
  channel: string;
  change: Change;
  file: File | null;
  onFile: (file: File | null) => void;
  errors: Errors;
}) {
  const formats = type.definition.formats ?? [];
  const maxSizeMb = type.definition.maxSizeMb ?? 50;
  const chosen = file ? ` Fichier choisi : ${file.name} (${formatSize(file.size)}).` : "";
  return (
    <div className="flex flex-col gap-4">
      {channels.length > 1 && (
        <SelectField
          label="Canal de réception"
          options={channels.map((c) => ({ value: c, label: CHANNEL_LABELS[c] ?? c }))}
          value={channel}
          error={errors["channel"]?.join(", ")}
          onChange={(e) => {
            change({ channel: e.currentTarget.value });
          }}
        />
      )}
      <FileField
        label="Fichier"
        description={`Formats : ${formats.map(formatLabel).join(", ")} ; ${String(maxSizeMb)} Mo au plus.${chosen}`}
        required
        accept={formats.join(",")}
        onFile={(next) => {
          if (next) onFile(next);
        }}
        error={errors["file"]?.join(", ")}
      />
    </div>
  );
}

export function InfoStep({
  fields,
  input,
  change,
  errors,
}: {
  fields: MetadataField[];
  input: DepositInput;
  change: Change;
  errors: Errors;
}) {
  const vipMember = isVipDomainMember(useSession().data);
  return (
    <div className="flex flex-col gap-6">
      <MetadataFields
        fields={fields}
        values={input.values}
        errors={errors}
        onChange={(values) => {
          change({ values });
        }}
      />
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-2 text-base font-semibold text-gray-900">Titulaire</legend>
        <SelectField
          label="Partie"
          options={PARTY_OPTIONS}
          value={input.partyType}
          onChange={(e) => {
            change({ partyType: e.currentTarget.value as PartyType });
          }}
        />
        <TextField
          label="Identifiant du titulaire"
          required
          error={errors[HOLDER_FIELD]?.join(", ")}
          value={input.partyId}
          onChange={(e) => {
            change({ partyId: e.currentTarget.value });
          }}
        />
      </fieldset>
      {vipMember && (
        <div className="flex flex-col gap-1">
          <CheckboxField
            label="Document VIP"
            aria-describedby="vip-du-depot"
            checked={input.vip}
            onChange={(e) => {
              change({ vip: e.currentTarget.checked });
            }}
          />
          <p id="vip-du-depot" className="text-sm text-gray-600">
            Un document VIP est lisible seulement par le parcours VIP, même pas par le parcours qui
            le dépose.
          </p>
        </div>
      )}
    </div>
  );
}

export function Review({
  type,
  fields,
  input,
  channel,
  file,
  onEdit,
}: {
  type: PublishedType;
  fields: MetadataField[];
  input: DepositInput;
  channel: string;
  file: File | null;
  onEdit: (step: StepId) => void;
}) {
  const vipMember = isVipDomainMember(useSession().data);
  const filled = fields.filter((f) => (input.values[f.name] ?? "").trim() !== "");
  const block = (step: StepId, title: string, items: [string, string][]) => (
    <div className="flex flex-col gap-3 border-b border-gray-100 pb-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <Button
          variant="ghost"
          aria-label={`Modifier : ${title}`}
          onClick={() => {
            onEdit(step);
          }}
        >
          Modifier
        </Button>
      </div>
      <KeyValues items={items} />
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {block("type", "Type de document", [["Type", type.definition.labels?.fr ?? type.code]])}
      {block("fichier", "Fichier", [
        ["Fichier", file ? `${file.name} (${formatSize(file.size)})` : "Aucun fichier choisi"],
        ["Canal de réception", CHANNEL_LABELS[channel] ?? channel],
      ])}
      {block("informations", "Informations", [
        ...filled.map((f): [string, string] => [f.label, input.values[f.name] ?? ""]),
        [
          "Titulaire",
          `${PARTY_TYPE_LABELS[input.partyType] ?? input.partyType} ${input.partyId.trim()}`,
        ],
        ...(vipMember ? [["Document VIP", input.vip ? "Oui" : "Non"] as [string, string]] : []),
      ])}
    </div>
  );
}
