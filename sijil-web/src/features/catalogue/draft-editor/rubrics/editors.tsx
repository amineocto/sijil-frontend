import { PARTY_ROLE_LABELS } from "@/shared/labels";
import { TextField } from "@/shared/ui";
import { CheckboxGroup, Switch } from "@/shared/ui/choices";
import { compact, objectOf, omit, stringsOf, text, type Json } from "./part";
import { usePart } from "./parts";

const ROLES = Object.entries(PARTY_ROLE_LABELS).map(([value, label]) => ({ value, label }));

export function PartiesEditor() {
  const part = usePart<Json>("parties");
  const roles = stringsOf(objectOf(part.value)["roles"]);
  return (
    <CheckboxGroup
      legend="Rôles des parties attendues"
      description="Le titulaire est toujours accepté. Cochez les autres rôles attendus, s'il y en a."
      options={ROLES}
      values={roles}
      onChange={(next) => {
        part.set(next.length ? { ...objectOf(part.value), roles: next } : undefined);
      }}
    />
  );
}

export function VisibilityEditor() {
  const visibility = usePart<Json>("visibility");
  const reuse = usePart<Json>("reuse");
  const v = objectOf(visibility.value);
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

export function FilenetEditor() {
  const part = usePart<Json>("filenet");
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
