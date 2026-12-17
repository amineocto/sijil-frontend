import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ErrorState } from "@/shared/ui/states";
import { api, call, isApiError, type Schemas } from "@/shared/api";
import { STATUS_LABELS } from "@/features/catalogue/shared/labels";
import { Page } from "@/shared/ui/page";
import { useDomainLabel } from "@/shared/domains";
import { typeName } from "@/features/catalogue/shared/typeName";
import { QueryState } from "@/shared/QueryState";
import { ChangesTable } from "@/features/catalogue/type-sheet/ChangesTable";
import { DefinitionView } from "@/features/catalogue/draft-editor/DefinitionView";
import { reviewProblems, today, toReview, type ReviewForm } from "@/features/catalogue/review/form";
import {
  Button,
  ConfirmDialog,
  DateField,
  Heading,
  Notice,
  Panel,
  RadioGroup,
  TextAreaField,
  TextLink,
} from "@/shared/ui";
import { formatDate } from "@/shared/labels";
import { queryKeys } from "@/shared/queryKeys";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import {
  readTypeVersion,
  useCatalogueType,
  type EditableTypeVersion,
  type TypeSheet,
} from "@/shared/typeQueries";

export function ReviewPage() {
  const params = useParams();
  const code = params["code"] ?? "";
  const version = Number(params["version"]);
  const reviewed = useQuery({
    queryKey: ["version", code, version],
    queryFn: ({ signal }) => readTypeVersion(code, version, signal),
  });
  const sheet = useCatalogueType(code);
  return (
    <Page
      title={`Revue du type ${reviewed.data ? typeName(reviewed.data.definition, code) : code}, version ${String(version)}`}
      subtitle="Différences avec la version publiée, puis votre décision."
      width="wide"
    >
      <QueryState query={reviewed}>
        {(data) => (
          <QueryState query={sheet}>{(type) => <Review reviewed={data} sheet={type} />}</QueryState>
        )}
      </QueryState>
    </Page>
  );
}

function Review({ reviewed, sheet }: { reviewed: EditableTypeVersion; sheet: TypeSheet }) {
  const [done, setDone] = useState<EditableTypeVersion>();
  const domainLabel = useDomainLabel();
  const previous = sheet.versions.find(
    (v) => v.version < reviewed.version && ["PUBLISHED", "DEPRECATED"].includes(v.status),
  );
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-gray-900">
        Parcours propriétaire : <strong>{domainLabel(sheet.ownerDomain)}</strong> — soumise par{" "}
        {sheet.versions.find((v) => v.version === reviewed.version)?.submittedBy ?? "—"}
      </p>
      <Changes
        before={previous?.definition ?? {}}
        after={reviewed.definition}
        since={previous?.version}
      />
      {done ? (
        <Notice tone="success" role="status" title="Revue enregistrée">
          La version {done.version} est à l&apos;état « {STATUS_LABELS[done.status]} ».{" "}
          <TextLink to="/catalogue/revues">Retour à la file de revue</TextLink>
        </Notice>
      ) : reviewed.status === "IN_REVIEW" ? (
        <Decision reviewed={reviewed} onDone={setDone} />
      ) : (
        <Notice tone="info" title="Rien à revoir" role="note">
          La version {reviewed.version} est à l&apos;état « {STATUS_LABELS[reviewed.status]} ».
        </Notice>
      )}
    </div>
  );
}

function Changes({
  before,
  after,
  since,
}: {
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  since: number | undefined;
}) {
  return (
    <Panel className="flex flex-col gap-4">
      <Heading level={3}>
        {since === undefined
          ? "Définition proposée (première version)"
          : `Différences avec la version publiée v${String(since)}`}
      </Heading>
      {since === undefined ? (
        <DefinitionView definition={after} />
      ) : (
        <ChangesTable before={before} after={after} empty="Aucune rubrique modifiée." />
      )}
    </Panel>
  );
}

type UndecidedReview = Omit<ReviewForm, "decision"> & { decision: ReviewForm["decision"] | "" };

const SUBMIT_LABELS: Record<UndecidedReview["decision"], string> = {
  "": "Enregistrer la décision",
  APPROVE: "Approuver et publier",
  REQUEST_CHANGES: "Demander des modifications",
};

function Decision({
  reviewed,
  onDone,
}: {
  reviewed: EditableTypeVersion;
  onDone: (done: EditableTypeVersion) => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<UndecidedReview>({
    decision: "",
    effectiveFrom: today(),
    reason: "",
    comment: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const review = useMutation({
    mutationFn: (body: Schemas["Review"]) =>
      call(
        api.POST("/api/document-types/{code}/versions/{version}/reviews", {
          params: {
            path: { code: reviewed.code, version: reviewed.version },
            header: { "If-Match": reviewed.etag ?? "" },
          },
          body,
        }),
      ),
    onSuccess: (done) => {
      onDone(done);
      void queryClient.invalidateQueries({ queryKey: ["version", reviewed.code] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogueType(reviewed.code) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.publishedType(reviewed.code) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.publishedTypes });
      void queryClient.invalidateQueries({ queryKey: ["types"] });
    },
  });
  const [confirmingPublication, setConfirmingPublication] = useState(false);
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(errors).length);
  const checkedReview = () => {
    if (form.decision === "") {
      setErrors({ decision: "Choisissez une décision" });
      return undefined;
    }
    const decided = { ...form, decision: form.decision };
    const problems = reviewProblems(decided);
    setErrors(problems);
    return Object.keys(problems).length > 0 ? undefined : toReview(decided);
  };
  const submit = () => {
    const checked = checkedReview();
    if (!checked) {
      refuse();
      return;
    }
    if (checked.decision === "APPROVE") setConfirmingPublication(true);
    else review.mutate(checked);
  };
  const publish = () => {
    setConfirmingPublication(false);
    const checked = checkedReview();
    if (checked) review.mutate(checked);
  };
  return (
    <Panel className="max-w-xl">
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Heading level={3}>Décision</Heading>
        <RadioGroup
          legend="Décision"
          name="decision"
          required
          value={form.decision}
          options={[
            { value: "APPROVE", label: "Approuver et publier" },
            { value: "REQUEST_CHANGES", label: "Demander des modifications" },
          ]}
          onChange={(value) => {
            setErrors({});
            setForm({ ...form, decision: value as ReviewForm["decision"] });
          }}
        />
        {errors["decision"] && (
          <p className="text-sm text-red-700" role="alert">
            {errors["decision"]}
          </p>
        )}
        {form.decision === "APPROVE" && (
          <DateField
            label="Date d'effet"
            description="Aujourd'hui ou plus tard"
            required
            value={form.effectiveFrom}
            error={errors["effectiveFrom"]}
            onChange={(effectiveFrom) => {
              setForm({ ...form, effectiveFrom });
            }}
          />
        )}
        {form.decision === "REQUEST_CHANGES" && (
          <TextAreaField
            label="Motif"
            description="Visible du contributeur sur la fiche du type"
            required
            value={form.reason}
            error={errors["reason"]}
            onChange={(e) => {
              setForm({ ...form, reason: e.currentTarget.value });
            }}
          />
        )}
        <TextAreaField
          label="Commentaire (facultatif)"
          value={form.comment}
          error={errors["comment"]}
          onChange={(e) => {
            setForm({ ...form, comment: e.currentTarget.value });
          }}
        />
        {problemSummary}
        <div>
          <Button type="submit" loading={review.isPending}>
            {SUBMIT_LABELS[form.decision]}
          </Button>
        </div>
        {confirmingPublication && (
          <ConfirmDialog
            title={`Publier la version ${String(reviewed.version)} du type ${typeName(reviewed.definition, reviewed.code)} ?`}
            confirmLabel="Publier la version"
            pending={review.isPending}
            onCancel={() => {
              setConfirmingPublication(false);
            }}
            onConfirm={publish}
          >
            La version s&apos;appliquera aux dépôts à compter du {formatDate(form.effectiveFrom)}.
            Une version publiée ne se modifie plus : toute correction demandera une nouvelle
            version.
          </ConfirmDialog>
        )}
        {isApiError(review.error) && review.error.status === 412 && (
          <Notice tone="danger" title="La version a changé depuis votre lecture">
            Rechargez la page avant de revoir.
          </Notice>
        )}
        {isApiError(review.error) && review.error.status !== 412 && (
          <ErrorState error={review.error} headingLevel={4} />
        )}
      </form>
    </Panel>
  );
}
