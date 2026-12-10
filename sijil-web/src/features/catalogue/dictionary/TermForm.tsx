import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import { errorLabel } from "@/features/catalogue/shared/labels";
import { Button, ConfirmDialog, SelectField, TextAreaField, TextField } from "@/shared/ui";
import { ChipsField } from "@/features/catalogue/draft-editor/rubrics/controls";
import {
  FORMAT_LABELS,
  PERSONAL_DATA_LABELS,
  STATUS_LABELS,
  type Term,
  type TermFormat,
} from "@/features/catalogue/dictionary/terms";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import {
  EMPTY,
  termProblems,
  termsOf,
  valuesOf,
  type Values,
} from "@/features/catalogue/dictionary/termValues";
import { MutationError } from "@/shared/MutationError";

const CODE_TAKEN = "Ce nom technique est déjà pris";

export function TermForm({
  current,
  readOnly,
  onCancel,
  onSaved,
}: {
  current: Term | undefined;
  readOnly: boolean;
  onCancel: () => void;
  onSaved: (term: Term) => void;
}) {
  const client = useQueryClient();
  const [v, setV] = useState<Values>(current ? valuesOf(current) : EMPTY);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [checked, setChecked] = useState(false);
  const set = (patch: Partial<Values>) => {
    setV((previous) => ({ ...previous, ...patch }));
  };
  const problems = termProblems(v, !current);
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(problems).length);
  const [confirmingWithdrawal, setConfirmingWithdrawal] = useState(false);
  const withdrawsTheTerm =
    current !== undefined && current.status !== "WITHDRAWN" && v.status === "WITHDRAWN";

  const save = useMutation({
    mutationFn: () =>
      current
        ? call(
            api.PUT("/api/metadata-terms/{code}", {
              params: { path: { code: current.code }, header: { "If-Match": current.etag ?? "" } },
              body: { ...termsOf(v), status: v.status },
            }),
          )
        : call(
            api.POST("/api/metadata-terms", {
              params: { header: { "Idempotency-Key": idempotencyKey } },
              body: { ...termsOf(v), code: v.code.trim(), format: v.format },
            }),
          ),
    onSuccess: (term) => {
      void client.invalidateQueries({ queryKey: ["metadata-terms"] });
      onSaved(term);
    },
  });
  const refused = isApiError(save.error) ? save.error.errorsByField() : {};
  if (isApiError(save.error) && save.error.status === 409) refused["code"] = [CODE_TAKEN];
  const shown = (key: string) =>
    (checked ? problems[key] : undefined) ?? refused[key]?.map(errorLabel).join(", ");

  return (
    <form
      ref={formRef}
      aria-label={
        readOnly && current
          ? `Terme ${current.code}`
          : current
            ? `Modification du terme ${current.code}`
            : "Nouveau terme"
      }
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (Object.keys(problems).length > 0) {
          refuse();
          return;
        }
        if (withdrawsTheTerm) setConfirmingWithdrawal(true);
        else save.mutate();
      }}
    >
      <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Nom technique"
            description={
              current ? "Ne change plus." : "Celui du schéma des types, par exemple expirationDate."
            }
            required
            readOnly={current !== undefined}
            value={v.code}
            error={shown("code")}
            onChange={(e) => {
              set({ code: e.currentTarget.value });
            }}
          />
          <SelectField
            label="Format"
            description={current ? "Ne change plus." : undefined}
            disabled={current !== undefined}
            options={Object.entries(FORMAT_LABELS).map(([value, label]) => ({ value, label }))}
            value={v.format}
            onChange={(e) => {
              set({ format: e.currentTarget.value as TermFormat });
            }}
          />
        </div>
        <TextField
          label="Libellé français"
          required
          value={v.labelFr}
          error={shown("labelFr")}
          onChange={(e) => {
            set({ labelFr: e.currentTarget.value });
          }}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Libellé arabe"
            error={shown("labelAr")}
            dir="rtl"
            lang="ar"
            value={v.labelAr}
            onChange={(e) => {
              set({ labelAr: e.currentTarget.value });
            }}
          />
          <TextField
            label="Libellé anglais"
            error={shown("labelEn")}
            lang="en"
            value={v.labelEn}
            onChange={(e) => {
              set({ labelEn: e.currentTarget.value });
            }}
          />
        </div>
        <TextAreaField
          label="Définition"
          error={shown("definition")}
          description="Ce que la métadonnée contient et d'où elle vient."
          rows={2}
          value={v.definition}
          onChange={(e) => {
            set({ definition: e.currentTarget.value });
          }}
        />
        {v.format === "TEXT" && (
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Longueur maximale"
              error={shown("maxLength")}
              type="number"
              min={1}
              value={v.maxLength}
              onChange={(e) => {
                set({ maxLength: e.currentTarget.value });
              }}
            />
            <TextField
              label="Motif"
              error={shown("pattern")}
              description="Expression régulière, par exemple ^[A-Z]{3}$."
              value={v.pattern}
              onChange={(e) => {
                set({ pattern: e.currentTarget.value });
              }}
            />
          </div>
        )}
        {v.format === "ENUM" && (
          <ChipsField
            label="Valeurs permises"
            placeholder="Ajouter une valeur"
            values={v.values}
            onChange={(values) => {
              set({ values });
            }}
          />
        )}
        {v.format === "ENUM" && shown("values") && (
          <p className="text-sm text-red-700" role="alert">
            {shown("values")}
          </p>
        )}
        {(v.format === "INTEGER" || v.format === "NUMBER") && (
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Minimum"
              error={shown("minimum")}
              type="number"
              value={v.minimum}
              onChange={(e) => {
                set({ minimum: e.currentTarget.value });
              }}
            />
            <TextField
              label="Maximum"
              error={shown("maximum")}
              type="number"
              value={v.maximum}
              onChange={(e) => {
                set({ maximum: e.currentTarget.value });
              }}
            />
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Donnée personnelle"
            description="Classification à confirmer avec le DPO (ADR 0018)."
            options={Object.entries(PERSONAL_DATA_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            value={v.personalData}
            onChange={(e) => {
              set({ personalData: e.currentTarget.value as Values["personalData"] });
            }}
          />
          <TextField
            label="Propriété FileNet"
            error={shown("filenetProperty")}
            description="Facultative tant que l'atelier FileNet n'a pas fixé les propriétés."
            value={v.filenetProperty}
            onChange={(e) => {
              set({ filenetProperty: e.currentTarget.value });
            }}
          />
        </div>
        {current && (
          <SelectField
            label="Statut"
            description="Un terme déprécié n'est plus admis dans une nouvelle version ; un terme retiré ne change plus."
            options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
            value={v.status}
            onChange={(e) => {
              set({ status: e.currentTarget.value as Values["status"] });
            }}
          />
        )}
      </fieldset>
      {problemSummary}
      <MutationError
        error={save.error}
        title="Enregistrement refusé"
        stale="Le terme a changé depuis son affichage : rechargez-le."
      />
      <div className="flex gap-3">
        {!readOnly && (
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
        )}
        <Button variant={readOnly ? "secondary" : "ghost"} onClick={onCancel}>
          {readOnly ? "Fermer" : "Annuler"}
        </Button>
      </div>
      {confirmingWithdrawal && current && (
        <ConfirmDialog
          title={`Retirer le terme ${current.labelFr} ?`}
          confirmLabel="Retirer le terme"
          danger
          pending={save.isPending}
          onCancel={() => {
            setConfirmingWithdrawal(false);
          }}
          onConfirm={() => {
            setConfirmingWithdrawal(false);
            save.mutate();
          }}
        >
          Un terme retiré ne peut plus être modifié ni choisi dans un type de document. Les types
          déjà publiés qui l&apos;emploient ne changent pas. Cette action est définitive.
        </ConfirmDialog>
      )}
    </form>
  );
}
