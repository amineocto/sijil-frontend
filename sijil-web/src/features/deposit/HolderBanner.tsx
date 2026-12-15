import { useState } from "react";
import { PARTY_OPTIONS, PARTY_TYPE_LABELS } from "@/shared/labels";
import type { PartyType } from "@/shared/types";
import { Button, SelectField, TextField } from "@/shared/ui";
import type { Holder } from "@/features/deposit/batch";

export function HolderBanner({
  holder,
  fromFolder,
  parcours,
  count,
  error,
  onChange,
}: {
  holder: Holder;
  fromFolder: boolean;
  parcours: string;
  count: number;
  error?: string;
  onChange: (patch: Partial<Holder>) => void;
}) {
  const [chosen, setChoosing] = useState(!fromFolder);
  const choosing = chosen || Boolean(error);
  const holderName = `${PARTY_TYPE_LABELS[holder.partyType] ?? holder.partyType} ${holder.partyId.trim()}`;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-orange-200 bg-orange-50 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-orange-800 uppercase">
            Dépôt pour
          </p>
          <h2 className="text-lg font-semibold text-gray-900">
            {choosing ? `Parcours ${parcours}` : `${holderName} · Parcours ${parcours}`}
          </h2>
        </div>
        <span className="rounded-full border border-orange-200 bg-white px-3 py-1 text-sm">
          {count} {count > 1 ? "pièces chargées" : "pièce chargée"}
        </span>
      </div>
      {choosing ? (
        <fieldset className="grid gap-4 md:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold text-gray-900">Titulaire du lot</legend>
          <SelectField
            label="Partie"
            options={PARTY_OPTIONS}
            value={holder.partyType}
            onChange={(e) => {
              onChange({ partyType: e.currentTarget.value as PartyType });
            }}
          />
          <TextField
            label="Identifiant du titulaire"
            required
            error={error}
            value={holder.partyId}
            onChange={(e) => {
              onChange({ partyId: e.currentTarget.value });
            }}
          />
        </fieldset>
      ) : (
        <div>
          <Button
            variant="ghost"
            onClick={() => {
              setChoosing(true);
            }}
          >
            Déposer pour un autre titulaire
          </Button>
        </div>
      )}
    </div>
  );
}
