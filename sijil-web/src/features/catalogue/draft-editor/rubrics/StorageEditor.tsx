import type { UseFormReturn } from "react-hook-form";
import type { EditorValues } from "@/features/catalogue/draft-editor/form";
import { TextField } from "@/shared/ui";
import { CheckboxGroup, Switch } from "@/shared/ui/choices";
import { ChipsField } from "@/shared/ui/ChipsField";
import { compact, objectOf, stringsOf, text, usePart, type Json } from "./part";

type Form = UseFormReturn<EditorValues>;

const KNOWN_FORMATS = [
  { value: "application/pdf", label: "PDF" },
  { value: "image/jpeg", label: "Image JPEG" },
  { value: "image/png", label: "Image PNG" },
  { value: "image/tiff", label: "Image TIFF" },
];

export function StorageEditor({ form }: { form: Form }) {
  const storage = usePart<Json>(form, "storage");
  const versioning = usePart<Json>(form, "versioning");
  const formats = usePart<string[]>(form, "formats");
  const maxSize = usePart<number>(form, "maxSizeMb");
  const s = objectOf(storage.value);
  const v = objectOf(versioning.value);
  const all = stringsOf(formats.value);
  const known = all.filter((f) => KNOWN_FORMATS.some((k) => k.value === f));
  const others = all.filter((f) => !KNOWN_FORMATS.some((k) => k.value === f));
  const setFormats = (next: string[]) => {
    formats.set(next.length ? next : undefined);
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Emplacement de stockage"
          description="Nom logique en minuscules, par exemple identite ; la clé de chaque objet est calculée par le serveur."
          required
          value={text(s["bucket"])}
          onChange={(e) => {
            const bucket = e.currentTarget.value.toLowerCase();
            storage.set(
              bucket || s["lossyRecompression"] !== undefined
                ? compact({ ...s, bucket })
                : undefined,
            );
          }}
        />
        <TextField
          label="Taille maximale d'un fichier (Mo)"
          type="number"
          min={1}
          required
          value={maxSize.value === undefined ? "" : text(maxSize.value)}
          onChange={(e) => {
            const n = e.currentTarget.value;
            maxSize.set(n === "" ? undefined : Number(n));
          }}
        />
      </div>
      <Switch
        label="Recompression avec perte autorisée"
        description="Réduit le poids des images ; à éviter pour une pièce à valeur probante."
        checked={s["lossyRecompression"] === true}
        onChange={(lossyRecompression) => {
          storage.set(compact({ ...s, lossyRecompression }));
        }}
      />
      <CheckboxGroup
        legend="Formats admis"
        options={KNOWN_FORMATS}
        values={known}
        onChange={(next) => {
          setFormats([...next, ...others]);
        }}
      />
      <ChipsField
        label="Autres formats"
        description="Type MIME, par exemple application/vnd.ms-excel."
        placeholder="application/…"
        values={others}
        normalize={(f) => f.toLowerCase()}
        onChange={(next) => {
          setFormats([...known, ...next]);
        }}
      />
      <Switch
        label="Nouvelles versions du fichier autorisées"
        checked={v["allowed"] === true}
        onChange={(allowed) => {
          versioning.set(compact({ ...v, allowed, max: allowed ? v["max"] : undefined }));
        }}
      />
      {v["allowed"] === true && (
        <TextField
          label="Nombre maximal de versions"
          description="Facultatif, de 1 à 1000."
          type="number"
          min={1}
          max={1000}
          value={v["max"] === undefined ? "" : text(v["max"])}
          onChange={(e) => {
            const n = e.currentTarget.value;
            versioning.set(compact({ ...v, max: n === "" ? undefined : Number(n) }));
          }}
        />
      )}
    </div>
  );
}
