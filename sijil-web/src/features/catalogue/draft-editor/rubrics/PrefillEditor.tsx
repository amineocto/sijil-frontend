import { SelectField } from "@/shared/ui";
import { objectOf, text, type Json } from "./part";
import { usePart } from "./parts";

export const READ_FIELDS = [
  { value: "documentNumber", label: "Numéro de la pièce" },
  { value: "surname", label: "Nom" },
  { value: "givenNames", label: "Prénoms" },
  { value: "birthDate", label: "Date de naissance" },
  { value: "expiryDate", label: "Date d'expiration" },
  { value: "nationality", label: "Nationalité" },
  { value: "issuingCountry", label: "Pays d'émission" },
  { value: "sex", label: "Sexe" },
];

const OPTIONS = [{ value: "", label: "Aucun" }, ...READ_FIELDS];

export function PrefillEditor({
  prefill,
  onChange,
}: {
  prefill: Json;
  onChange: (next: Json | undefined) => void;
}) {
  const schema = usePart<Json>("metadataSchema");
  const properties = objectOf(objectOf(schema.value)["properties"]);
  const names = Object.keys(properties);
  if (names.length === 0) return null;
  const choose = (name: string, field: string) => {
    const others = Object.entries(prefill).filter(([key]) => key !== name);
    const next: Json = Object.fromEntries(field ? [...others, [name, field]] : others);
    onChange(Object.keys(next).length ? next : undefined);
  };
  return (
    <fieldset className="flex flex-col gap-4 border-s-2 border-orange-100 ps-4">
      <legend className="text-sm font-semibold text-gray-900">Pré-remplissage</legend>
      <p className="text-sm text-gray-600">
        Rubriques remplies à partir du fichier avant le dépôt, à vérifier par le conseiller.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {names.map((name) => {
          const label = text(objectOf(properties[name])["title"]) || name;
          return (
            <SelectField
              key={name}
              label={`${label}, lu depuis`}
              options={OPTIONS}
              value={text(prefill[name])}
              onChange={(e) => {
                choose(name, e.currentTarget.value);
              }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
