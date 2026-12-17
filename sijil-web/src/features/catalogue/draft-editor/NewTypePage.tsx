import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { ErrorState } from "@/shared/ui/states";
import { api, call, isApiError } from "@/shared/api";
import { Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { useSession } from "@/shared/session";
import { useDomainLabel } from "@/shared/domains";
import { errorLabel } from "@/features/catalogue/shared/labels";
import { Button, Panel, SelectField, TextField } from "@/shared/ui";
import { ProblemSummary } from "@/shared/refusedSubmit";
import { CODE_HINT, idProblem, textProblem, UPPER_CODE } from "@/shared/validation";

interface NewTypeValues {
  code: string;
  referentDomain: string;
  labelFr: string;
}

type Problems = Partial<Record<keyof NewTypeValues, string>>;

function newTypeProblems(values: NewTypeValues): Problems {
  const problems: Record<keyof NewTypeValues, string | undefined> = {
    code: idProblem(values.code, UPPER_CODE, { hint: CODE_HINT }),
    referentDomain: values.referentDomain ? undefined : "Choisissez un parcours",
    labelFr:
      values.labelFr.trim() === ""
        ? "Le libellé français est obligatoire"
        : textProblem(values.labelFr, { max: 120 }),
  };
  return Object.fromEntries(Object.entries(problems).filter(([, problem]) => problem));
}

export function NewTypePage() {
  const session = useSession();
  return (
    <Page
      title="Nouveau type de document"
      subtitle="Le type naît en brouillon (version 1) ; il sera publié après contrôles et revue."
      width="narrow"
    >
      <QueryState query={session}>{(data) => <NewTypeForm domains={data.domains} />}</QueryState>
    </Page>
  );
}

const FIELD_OF_SERVER: Record<string, keyof NewTypeValues> = {
  code: "code",
  referentDomain: "referentDomain",
  "definition/labels/fr": "labelFr",
};

function NewTypeForm({ domains }: { domains: string[] }) {
  const navigate = useNavigate();
  const domainLabel = useDomainLabel();
  const [values, setValues] = useState<NewTypeValues>({
    code: "",
    referentDomain: domains[0] ?? "",
    labelFr: "",
  });
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<Problems>({});
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const create = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/document-types", {
          params: { header: { "Idempotency-Key": idempotencyKey } },
          body: {
            code: values.code.trim(),
            referentDomain: values.referentDomain,
            definition: { labels: { fr: values.labelFr.trim() } },
          },
        }),
      ),
    onSuccess: (created) => void navigate(`/catalogue/types/${created.code}/brouillon`),
    onError: (error) => {
      if (!isApiError(error)) return;
      if (error.status === 409) {
        setRefused({ code: "Ce code existe déjà" });
        return;
      }
      setRefused(
        Object.fromEntries(
          error.fieldErrors.flatMap(({ field, code }) => {
            const name = FIELD_OF_SERVER[field];
            return name ? [[name, errorLabel(code)]] : [];
          }),
        ),
      );
    },
  });
  const local = newTypeProblems(values);
  const errors = { ...(checked ? local : {}), ...refused };
  const change = (patch: Partial<NewTypeValues>) => {
    setValues({ ...values, ...patch });
    setRefused({});
  };
  return (
    <Panel className="max-w-lg">
      <form
        noValidate
        aria-label="Nouveau type"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setChecked(true);
          if (Object.keys(local).length === 0) create.mutate();
        }}
      >
        <TextField
          label="Code"
          required
          description={CODE_HINT}
          error={errors.code}
          value={values.code}
          onChange={(e) => {
            change({ code: e.currentTarget.value });
          }}
        />
        <SelectField
          label="Parcours référent"
          required
          options={domains.map((p) => ({ value: p, label: domainLabel(p) }))}
          error={errors.referentDomain}
          value={values.referentDomain}
          onChange={(e) => {
            change({ referentDomain: e.currentTarget.value });
          }}
        />
        <TextField
          label="Libellé français"
          required
          error={errors.labelFr}
          value={values.labelFr}
          onChange={(e) => {
            change({ labelFr: e.currentTarget.value });
          }}
        />
        {isApiError(create.error) &&
          create.error.status !== 409 &&
          !placedUnderFields(create.error.fieldErrors) && (
            <ErrorState error={create.error} headingLevel={3} />
          )}
        {checked && <ProblemSummary count={Object.keys(local).length} />}
        <div>
          <Button type="submit" loading={create.isPending}>
            Créer le brouillon
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function placedUnderFields(errors: readonly { field: string }[]): boolean {
  return errors.length > 0 && errors.every(({ field }) => field in FIELD_OF_SERVER);
}
