import type { UseFormReturn } from "react-hook-form";
import type { EditorValues } from "@/features/catalogue/draft-editor/form";
import { PARTY_ROLE_LABELS } from "@/shared/labels";
import { TextField } from "@/shared/ui";
import { CheckboxGroup, Switch } from "./controls";
import { compact, objectOf, omit, stringsOf, text, usePart, type Json } from "./part";

type Form = UseFormReturn<EditorValues>;

const ROLES = Object.entries(PARTY_ROLE_LABELS).map(([value, label]) => ({ value, label }));

/** Identité : rôles des parties attendues sur le document. */
export function PartiesEditor({ form }: { form: Form }) {
  const part = usePart<Json>(form, "parties");
  const roles = stringsOf(objectOf(part.value)["roles"]);
  return (
    <CheckboxGroup
      legend="Rôles des parties attendues"
      description="Le titulaire est toujours accepté."
      options={ROLES}
      values={roles}
      onChange={(next) => {
        part.set(next.length ? { ...objectOf(part.value), roles: next } : undefined);
      }}
    />
  );
}

/** Visibilité et réutilisation, à côté de la sensibilité. */
export function VisibilityEditor({ form }: { form: Form }) {
  const visibility = usePart<Json>(form, "visibility");
  const reuse = usePart<Json>(form, "reuse");
  const v = objectOf(visibility.value);
  // `client` est l'ancien nom de `portfolio` (ADR 0025) : lu, puis réécrit sous le nouveau nom.
  const portfolio = (v["portfolio"] ?? v["client"]) === true;
  const update = (patch: Json) => {
    const rest = omit(v, ["client"]);
    visibility.set(
      compact({ portfolio, subsidiaries: v["subsidiaries"] === true, ...rest, ...patch }),
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <Switch
        label="Éligible au portefeuille client 360"
        description="Le type y apparaît si l'administration du parcours le partage."
        checked={portfolio}
        onChange={(next) => {
          update({ portfolio: next });
        }}
      />
      <Switch
        label="Visible des filiales"
        checked={v["subsidiaries"] === true}
        onChange={(subsidiaries) => {
          update({ subsidiaries });
        }}
      />
      <Switch
        label="Réutilisable par d'autres parcours"
        description="Un autre parcours peut déclarer ce type dans ses propres dossiers."
        checked={objectOf(reuse.value)["allowed"] === true}
        onChange={(allowed) => {
          reuse.set({ allowed });
        }}
      />
    </div>
  );
}

/** Correspondance FileNet, facultative (consultation et reprise future). */
export function FilenetEditor({ form }: { form: Form }) {
  const part = usePart<Json>(form, "filenet");
  const f = objectOf(part.value);
  const update = (patch: Json) => {
    const next = compact({ ...f, ...patch });
    part.set(Object.keys(next).length ? next : undefined);
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-600">
        Facultative : à renseigner seulement si ce type existe déjà dans FileNet.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Classe documentaire FileNet"
          value={text(f["documentClass"])}
          onChange={(e) => {
            update({ documentClass: e.currentTarget.value });
          }}
        />
        <TextField
          label="Valeur du type dans FileNet"
          value={text(f["typeValue"])}
          onChange={(e) => {
            update({ typeValue: e.currentTarget.value });
          }}
        />
      </div>
    </div>
  );
}
