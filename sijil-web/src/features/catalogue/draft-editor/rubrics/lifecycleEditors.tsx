import { SelectField, TextField } from "@/shared/ui";
import { PeriodField } from "@/shared/ui/PeriodField";
import { compact, objectOf, text, type Json } from "./part";
import { usePart, usePartProblem } from "./parts";

const EXPIRES = [
  { value: "NONE", label: "Pas d'expiration" },
  { value: "FROM_METADATA", label: "Lue dans une métadonnée de date" },
  { value: "COMPUTED", label: "Calculée : date du document plus une durée" },
];

export function ValidityEditor() {
  const part = usePart<Json>("validity");
  const problems = { duration: usePartProblem("/validity/duration") };
  const metadata = usePart<Json>("metadataSchema");
  const v = objectOf(part.value);
  const dateFields = Object.entries(objectOf(objectOf(metadata.value)["properties"]))
    .filter(([, p]) => objectOf(p)["format"] === "date")
    .map(([name, p]) => ({ value: name, label: text(objectOf(p)["title"]) || name }));
  const update = (patch: Json) => {
    part.set(compact({ ...v, ...patch }));
  };
  return (
    <div className="flex flex-col gap-4">
      <SelectField
        label="Expiration de la pièce"
        placeholder="Non renseignée"
        options={EXPIRES}
        value={text(v["expiresAt"])}
        onChange={(e) => {
          const expiresAt = e.currentTarget.value || undefined;
          part.set(
            expiresAt ? compact({ expiresAt, field: undefined, duration: undefined }) : undefined,
          );
        }}
      />
      {v["expiresAt"] === "FROM_METADATA" && (
        <SelectField
          label="Métadonnée qui porte la date d'expiration"
          description={
            dateFields.length === 0
              ? "Ajoutez d'abord une métadonnée au format date dans la rubrique Métadonnées."
              : undefined
          }
          placeholder="Choisir une métadonnée"
          options={dateFields}
          value={text(v["field"])}
          onChange={(e) => {
            update({ field: e.currentTarget.value || undefined });
          }}
        />
      )}
      {v["expiresAt"] === "COMPUTED" && (
        <PeriodField
          label="Durée de validité"
          error={problems.duration}
          description="À compter de la date du document."
          required
          value={v["duration"] as string | undefined}
          onChange={(duration) => {
            update({ duration });
          }}
        />
      )}
    </div>
  );
}

const START_EVENTS = [
  { value: "CREATION", label: "Création du document" },
  { value: "END_OF_RELATIONSHIP", label: "Fin de la relation client" },
  { value: "CONTRACT_END", label: "Échéance du contrat" },
  { value: "EXPIRATION", label: "Expiration du document" },
  { value: "BUSINESS_EVENT", label: "Événement métier" },
];

const ON_EXPIRY = [
  { value: "NONE", label: "Conserver, aucune action" },
  { value: "PURGE", label: "Purger (si la purge est activée pour le parcours)" },
];

export function RetentionEditor() {
  const part = usePart<Json>("retention");
  const problems = {
    duration: usePartProblem("/retention/duration"),
    coldAfter: usePartProblem("/retention/coldAfter"),
  };
  const r = objectOf(part.value);
  const update = (patch: Json) => {
    const next = compact({ ...r, ...patch });
    part.set(Object.keys(next).length ? next : undefined);
  };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField
        label="Politique de rétention"
        description="Facultative : code d'une politique validée par la conformité, par exemple KYC_10Y. Si vous en citez une, ses termes remplacent ceux saisis ici à la soumission."
        value={text(r["policy"])}
        onChange={(e) => {
          update({ policy: e.currentTarget.value.toUpperCase() });
        }}
      />
      <SelectField
        label="Point de départ"
        required
        placeholder="Choisir"
        options={START_EVENTS}
        value={text(r["startEvent"])}
        onChange={(e) => {
          const startEvent = e.currentTarget.value || undefined;
          update({
            startEvent,
            eventCode: startEvent === "BUSINESS_EVENT" ? r["eventCode"] : undefined,
          });
        }}
      />
      {r["startEvent"] === "BUSINESS_EVENT" && (
        <TextField
          label="Code de l'événement métier"
          value={text(r["eventCode"])}
          onChange={(e) => {
            update({ eventCode: e.currentTarget.value.toUpperCase() });
          }}
        />
      )}
      <PeriodField
        label="Durée de conservation"
        error={problems.duration}
        required
        value={r["duration"] as string | undefined}
        onChange={(duration) => {
          update({ duration });
        }}
      />
      <PeriodField
        label="Passage en archive froide après"
        error={problems.coldAfter}
        description="Facultatif."
        value={r["coldAfter"] as string | undefined}
        onChange={(coldAfter) => {
          update({ coldAfter });
        }}
      />
      <SelectField
        label="À l'échéance"
        required
        placeholder="Choisir"
        options={ON_EXPIRY}
        value={text(r["onExpiry"])}
        onChange={(e) => {
          update({ onExpiry: e.currentTarget.value || undefined });
        }}
      />
      <TextField
        label="Base légale"
        description="Facultative : la raison juridique de la conservation."
        maxLength={500}
        value={text(r["legalBasis"])}
        onChange={(e) => {
          update({ legalBasis: e.currentTarget.value });
        }}
      />
      <TextField
        label="Référence du texte"
        description="Facultative, par exemple l'article de loi."
        maxLength={200}
        value={text(r["legalReference"])}
        onChange={(e) => {
          update({ legalReference: e.currentTarget.value });
        }}
      />
    </div>
  );
}
