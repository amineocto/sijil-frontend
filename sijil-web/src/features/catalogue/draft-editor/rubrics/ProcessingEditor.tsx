import { SelectField, TextField } from "@/shared/ui";
import { CheckboxGroup, Switch } from "@/shared/ui/choices";
import { ChipsField } from "@/shared/ui/ChipsField";
import { compact, objectOf, stringsOf, text, type Json } from "./part";
import { usePart, usePartProblem } from "./parts";
import { useDomains } from "@/shared/domains";
import { PrefillEditor } from "./PrefillEditor";

const EXTRACTIONS = [
  { value: "NONE", label: "Aucune" },
  { value: "MRZ", label: "Bande MRZ (pièce d'identité)" },
  { value: "QR", label: "Code QR (non décodé pour l'instant)" },
  { value: "SERVICE", label: "Service d'extraction" },
];

export function ProcessingEditor() {
  const origins = usePart<Json>("origins");
  const processing = usePart<Json>("processing");
  const channelsProblem = usePartProblem("/origins/channels");
  const keywordsProblem = usePartProblem("/processing/detection/keywords");
  const o = objectOf(origins.value);
  const p = objectOf(processing.value);
  const detection = objectOf(p["detection"]);
  const domains = useDomains();
  const updateOrigins = (patch: Json) => {
    const next = compact({ ...o, ...patch });
    origins.set(Object.keys(next).length ? next : undefined);
  };
  const updateProcessing = (patch: Json) => {
    processing.set(compact({ ...p, ...patch }));
  };
  const updateDetection = (patch: Json) => {
    updateProcessing({ detection: compact({ ...detection, ...patch }) });
  };
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4" aria-labelledby="origines">
        <h3 id="origines" className="text-base font-semibold text-gray-900">
          Origines
        </h3>
        <CheckboxGroup
          legend="Parcours qui déposent ce type"
          required
          options={(domains.data ?? []).map((x) => ({ value: x.code, label: x.label }))}
          values={stringsOf(o["domains"])}
          onChange={(next) => {
            updateOrigins({ domains: next.length ? next : undefined });
          }}
        />
        <ChipsField
          label="Canaux de collecte"
          required
          error={channelsProblem}
          description="En majuscules, par exemple BRANCH, ONLINE, CRC."
          values={stringsOf(o["channels"])}
          normalize={(c) => c.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}
          onChange={(next) => {
            updateOrigins({ channels: next.length ? next : undefined });
          }}
        />
        <Switch
          label="Collectable pour un prospect"
          description="Avant l'identification du client : oui pour une CIN ou un justificatif de domicile, non pour un relevé de compte."
          checked={o["prospect"] === true}
          onChange={(prospect) => {
            updateOrigins({ prospect });
          }}
        />
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="apres-admission">
        <h3 id="apres-admission" className="text-base font-semibold text-gray-900">
          Après l&apos;admission
        </h3>
        <Switch
          label="Antivirus"
          description="Recherche les virus dans chaque fichier déposé avant de le rendre consultable."
          checked={p["antivirus"] !== false}
          onChange={(antivirus) => {
            updateProcessing({ antivirus });
          }}
        />
        <Switch
          label="Reconnaissance du texte (OCR)"
          description="Rend le document trouvable en plein texte."
          checked={p["ocr"] === true}
          onChange={(ocr) => {
            updateProcessing({ ocr });
          }}
        />
        <SelectField
          label="Extraction de champs"
          options={EXTRACTIONS}
          value={text(p["extraction"]) || "NONE"}
          onChange={(e) => {
            updateProcessing({ extraction: e.currentTarget.value });
          }}
        />
        {(text(p["extraction"]) || "NONE") !== "NONE" && (
          <PrefillEditor
            prefill={objectOf(p["prefill"])}
            onChange={(prefill) => {
              updateProcessing({ prefill });
            }}
          />
        )}
        <Switch
          label="Détection du type"
          description="Signale un document déposé sous un autre type (« type à vérifier »)."
          checked={detection["enabled"] === true}
          onChange={(enabled) => {
            updateDetection({ enabled });
          }}
        />
        {detection["enabled"] === true && (
          <div className="grid gap-4 border-s-2 border-orange-100 ps-4 md:grid-cols-2">
            <ChipsField
              label="Mots-clés qui signalent ce type"
              error={keywordsProblem}
              placeholder="Un mot-clé, puis Entrée"
              values={stringsOf(detection["keywords"])}
              onChange={(keywords) => {
                updateDetection({ keywords: keywords.length ? keywords : undefined });
              }}
            />
            <TextField
              label="Code MRZ"
              description="ID pour une CIN, P pour un passeport."
              maxLength={2}
              value={text(detection["mrz"])}
              onChange={(e) => {
                updateDetection({ mrz: e.currentTarget.value.toUpperCase() });
              }}
            />
            <TextField
              label="Score minimal"
              description="Entre 0 et 1."
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={detection["minScore"] === undefined ? "" : text(detection["minScore"])}
              onChange={(e) => {
                const n = e.currentTarget.value;
                updateDetection({ minScore: n === "" ? undefined : Number(n) });
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
