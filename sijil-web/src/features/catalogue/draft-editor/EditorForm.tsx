import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import { api, call, isApiError } from "@/shared/api";
import { readTypeVersion, type EditableTypeVersion } from "@/shared/typeQueries";
import { errorLabel, STATUS_LABELS } from "@/features/catalogue/shared/labels";
import {
  editorResolver,
  fieldOfPointer,
  toDefinition,
  toValues,
  type EditorValues,
} from "@/features/catalogue/draft-editor/form";
import { Button, ButtonLink, ConfirmDialog, Notice, Panel, Tag, TextLink } from "@/shared/ui";
import {
  definitionProblems,
  type DefinitionProblem,
} from "@/features/catalogue/draft-editor/definitionChecks";
import { queryKeys } from "@/shared/queryKeys";
import { ProblemSummary } from "@/shared/refusedSubmit";
import { Rubrics } from "@/features/catalogue/draft-editor/Rubrics";
import { rubricOf } from "@/features/catalogue/shared/rubrics";
import { PendingChecks } from "@/features/catalogue/draft-editor/PendingChecks";
import { rubricsWithChecks } from "@/features/catalogue/shared/pendingChecks";
import { usePartsStore } from "@/features/catalogue/draft-editor/rubrics/parts";
import { MutationError } from "@/shared/MutationError";
import {
  firstRubric,
  placeOf,
  problemCountOf,
  problemsByPointer,
  rubricOfFirstError,
  useRestoredDraft,
} from "@/features/catalogue/draft-editor/editorGuards";
import { useLeaveGuard } from "@/shared/leaveGuard";

const CHANGED_ELSEWHERE =
  "Le brouillon a été modifié entre-temps : reprenez la dernière version, votre saisie est gardée.";

export function EditorForm({ initial }: { initial: EditableTypeVersion }) {
  const queryClient = useQueryClient();
  const [etag, setEtag] = useState(initial.etag);
  const [unplaced, setUnplaced] = useState<string[]>([]);
  const [params] = useSearchParams();
  const [tab, setTab] = useState(firstRubric(params.get("rubrique")));
  const pending = initial.status === "DRAFT" ? initial.pendingChecks : [];
  const [initialValues] = useState(() => toValues(initial.definition));
  const form = useForm<EditorValues>({
    resolver: editorResolver,
    defaultValues: initialValues,
    mode: "onSubmit",
  });
  const parts = usePartsStore(initialValues.parts);
  const [attempted, setAttempted] = useState(false);
  const dirty = form.formState.isDirty || parts.changed;
  const restored = useRestoredDraft(form, parts, `type:${initial.code}`, dirty);
  const blocker = useLeaveGuard(dirty);
  const save = useMutation({
    mutationFn: (values: EditorValues) =>
      call(
        api.PUT("/api/document-types/{code}/versions/{version}", {
          params: {
            path: { code: initial.code, version: initial.version },
            header: { "If-Match": etag ?? "" },
          },
          body: { definition: toDefinition(values) },
        }),
      ),
    onSuccess: (saved, values) => {
      setEtag(saved.etag);
      setUnplaced([]);
      parts.setProblems({});
      form.reset(values);
      parts.saved();
      queryClient.setQueryData(queryKeys.draft(initial.code), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogueType(initial.code) });
    },
    onError: (error) => {
      if (!isApiError(error)) return;
      place(
        error.fieldErrors.map(({ field, code }) => ({ pointer: field, message: errorLabel(code) })),
      );
    },
  });
  const latest = useMutation({
    mutationFn: () => readTypeVersion(initial.code, initial.version),
    onSuccess: (fresh) => {
      setEtag(fresh.etag);
      save.reset();
    },
  });
  const place = (problems: DefinitionProblem[]) => {
    const notPlaced: string[] = [];
    const byName = new Map<string, string[]>();
    for (const { pointer, message } of problems) {
      const name = fieldOfPointer(pointer);
      if (name) byName.set(name, [...(byName.get(name) ?? []), message]);
      else notPlaced.push(`${placeOf(pointer)} : ${message}`);
    }
    for (const [name, messages] of byName) {
      form.setError(name as keyof EditorValues, { type: "server", message: messages.join(" ; ") });
    }
    parts.setProblems(problemsByPointer(problems));
    const first = problems.find(({ pointer }) => fieldOfPointer(pointer));
    if (first) setTab(rubricOf(first.pointer).id);
    setUnplaced(notPlaced);
  };
  const editable = initial.status === "DRAFT";
  const stale = isApiError(save.error) && save.error.status === 412;

  return (
    <form
      noValidate
      aria-label="Définition du type"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        setAttempted(true);
        void form.handleSubmit(
          (values) => {
            const full = { ...values, parts: parts.parts };
            const problems = definitionProblems(toDefinition(full));
            if (problems.length > 0) place(problems);
            else save.mutate(full);
          },
          (errors) => {
            const rubric = rubricOfFirstError(errors);
            if (rubric) setTab(rubric);
          },
        )(event);
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Tag variant="outline">Version {initial.version}</Tag>
        <Tag>{STATUS_LABELS[initial.status]}</Tag>
        <TextLink to={`/catalogue/types/${initial.code}`}>Voir la fiche</TextLink>
      </div>
      {initial.reviewReason && (
        <Notice tone="warning" title="Modifications demandées par la revue" role="note">
          {initial.reviewReason}
        </Notice>
      )}
      {!editable && (
        <Notice tone="info" title="Version non modifiable" role="note">
          Cette version est à l&apos;état « {STATUS_LABELS[initial.status]} ».
        </Notice>
      )}
      <div id="rubriques" className="scroll-mt-4">
        <Panel>
          <Rubrics
            form={form}
            parts={parts}
            readOnly={!editable}
            selected={tab}
            onSelect={setTab}
            pending={attempted ? rubricsWithChecks(pending) : undefined}
          />
        </Panel>
      </div>
      {restored && dirty && (
        <Notice tone="info" role="status" title="Votre saisie non enregistrée a été reprise">
          Enregistrez-la pour la garder.
        </Notice>
      )}
      {save.isSuccess && !dirty && (
        <Notice tone="success" role="status" title="Brouillon enregistré" />
      )}
      {unplaced.length > 0 && (
        <Notice tone="danger" title="À corriger avant d'enregistrer">
          <ul className="list-disc ps-5">
            {unplaced.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Notice>
      )}
      {save.error && (!isApiError(save.error) || save.error.status !== 422) && (
        <MutationError error={save.error} title="Enregistrement refusé" stale={CHANGED_ELSEWHERE}>
          {stale && (
            <div>
              <Button
                variant="secondary"
                size="sm"
                loading={latest.isPending}
                onClick={() => {
                  latest.mutate();
                }}
              >
                Reprendre la dernière version
              </Button>
            </div>
          )}
        </MutationError>
      )}
      <MutationError error={latest.error} title="Dernière version indisponible" />
      {form.formState.submitCount > 0 && (
        <ProblemSummary count={problemCountOf(form.formState.errors)} />
      )}
      {editable && (attempted || pending.length === 0) && (
        <PendingChecks checks={pending} onOpen={setTab} />
      )}
      {editable && (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
          <ButtonLink
            to={`/catalogue/types/${initial.code}/soumission`}
            variant="secondary"
            disabled={dirty}
          >
            Soumettre
          </ButtonLink>
        </div>
      )}
      {blocker.state === "blocked" && (
        <ConfirmDialog
          title="Quitter sans enregistrer ?"
          confirmLabel="Quitter"
          cancelLabel="Rester sur le brouillon"
          danger
          onConfirm={() => {
            blocker.proceed();
          }}
          onCancel={() => {
            blocker.reset();
          }}
        >
          Vos modifications non enregistrées seront perdues.
        </ConfirmDialog>
      )}
    </form>
  );
}
