import { useEffect, useState } from "react";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { useParams, useSearchParams } from "react-router";
import { ErrorState } from "@/shared/ui/states";
import { api, call, isApiError, type Schemas } from "@/shared/api";
import { errorLabel, STATUS_LABELS } from "@/features/catalogue/shared/labels";
import { Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import {
  editorSchema,
  fieldOfPointer,
  toDefinition,
  toValues,
  type EditorValues,
} from "@/features/catalogue/draft-editor/form";
import { Button, ButtonLink, Notice, Panel, Tag, TextLink } from "@/shared/ui";
import { NoDraft } from "@/features/catalogue/shared/NoDraft";
import {
  definitionProblems,
  type DefinitionProblem,
} from "@/features/catalogue/draft-editor/definitionChecks";
import { queryKeys } from "@/shared/queryKeys";
import { ProblemSummary } from "@/shared/refusedSubmit";
import { Rubrics } from "@/features/catalogue/draft-editor/Rubrics";
import { RUBRICS } from "@/features/catalogue/shared/rubrics";
import { PendingChecks } from "@/features/catalogue/draft-editor/PendingChecks";
import { rubricsWithChecks } from "@/features/catalogue/shared/pendingChecks";

export function EditorPage() {
  const code = useParams()["code"] ?? "";
  const editor = useQuery({
    queryKey: ["editor", code],
    queryFn: () => call(api.GET("/api/types/{code}/editor", { params: { path: { code } } })),
  });
  return (
    <Page
      title={`Brouillon du type ${code}`}
      subtitle="La version publiée reste en vigueur pour les dépôts jusqu'à la publication de ce brouillon."
      width="wide"
    >
      <QueryState query={editor} notFound={<NoDraft code={code} />}>
        {(data) => <EditorForm key={String(data.version)} initial={data} />}
      </QueryState>
    </Page>
  );
}

function EditorForm({ initial }: { initial: Schemas["Editor"] }) {
  const queryClient = useQueryClient();
  const [etag, setEtag] = useState(initial.etag);
  const [unplaced, setUnplaced] = useState<string[]>([]);
  const [params] = useSearchParams();
  const asked = params.get("rubrique");
  const [tab, setTab] = useState(
    RUBRICS.find((r) => r.id === asked)?.id ?? (RUBRICS[0]?.id as string),
  );
  const pending = initial.status === "DRAFT" ? initial.pendingChecks : [];
  const form = useForm<EditorValues>({
    resolver: zodResolver(editorSchema),
    defaultValues: toValues(initial.definition),
    mode: "onBlur",
  });
  const restored = useRestoredDraft(form, `type:${initial.code}`);
  const save = useMutation({
    mutationFn: (values: EditorValues) =>
      call(
        api.PUT("/api/types/{code}/editor", {
          params: {
            path: { code: initial.code },
            header: { "If-Match": etag },
          },
          body: { definition: toDefinition(values) },
        }),
      ),
    onSuccess: (saved, values) => {
      setEtag(saved.etag);
      setUnplaced([]);
      form.reset(values);
      queryClient.setQueryData(["editor", initial.code], saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogueType(initial.code) });
    },
    onError: (error) => {
      if (!isApiError(error)) return;
      place(
        error.fieldErrors.map(({ field, code }) => ({ pointer: field, message: errorLabel(code) })),
      );
    },
  });
  const place = (problems: DefinitionProblem[]) => {
    const notPlaced: string[] = [];
    const byName = new Map<string, string[]>();
    for (const { pointer, message } of problems) {
      const name = fieldOfPointer(pointer);
      if (name) byName.set(name, [...(byName.get(name) ?? []), message]);
      else notPlaced.push(`${pointer} : ${message}`);
    }
    for (const [name, messages] of byName) {
      form.setError(name as keyof EditorValues, { type: "server", message: messages.join(" ; ") });
    }
    setUnplaced(notPlaced);
  };
  const editable = initial.status === "DRAFT";

  return (
    <form
      noValidate
      aria-label="Définition du type"
      className="flex flex-col gap-4"
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          const problems = definitionProblems(toDefinition(values));
          if (problems.length > 0) place(problems);
          else save.mutate(values);
        })(event)
      }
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
            readOnly={!editable}
            selected={tab}
            onSelect={setTab}
            pending={rubricsWithChecks(pending)}
          />
        </Panel>
      </div>
      {restored && form.formState.isDirty && (
        <Notice tone="info" role="status" title="Votre saisie non enregistrée a été reprise">
          Enregistrez-la pour la garder.
        </Notice>
      )}
      {save.isSuccess && !form.formState.isDirty && (
        <Notice tone="success" role="status" title="Brouillon enregistré" />
      )}
      {unplaced.length > 0 && (
        <Notice tone="danger" title="Erreurs signalées par le serveur">
          <ul className="list-disc ps-5">
            {unplaced.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Notice>
      )}
      {isApiError(save.error) && save.error.status === 412 && (
        <Notice tone="danger" title="Le brouillon a été modifié entre-temps">
          Rechargez la page pour repartir de la dernière version, puis refaites vos modifications.
        </Notice>
      )}
      {isApiError(save.error) && ![412, 422].includes(save.error.status) && (
        <ErrorState error={save.error} headingLevel={3} />
      )}
      {form.formState.submitCount > 0 && (
        <ProblemSummary count={problemCountOf(form.formState.errors)} />
      )}
      {editable && <PendingChecks checks={pending} onOpen={setTab} />}
      {editable && (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
          <ButtonLink
            to={`/catalogue/types/${initial.code}/soumission`}
            variant="secondary"
            disabled={form.formState.isDirty || pending.length > 0}
          >
            Soumettre
          </ButtonLink>
        </div>
      )}
    </form>
  );
}

export function DefinitionView({ definition }: { definition: Record<string, unknown> }) {
  const form = useForm<EditorValues>({ defaultValues: toValues(definition) });
  return (
    <div role="group" aria-label="Définition du type, en lecture seule">
      <Rubrics form={form} readOnly />
    </div>
  );
}

function useRestoredDraft(form: UseFormReturn<EditorValues>, key: string): boolean {
  const [restored] = useState(() => takeDraft(key) as EditorValues | undefined);
  useDraftKeeper(key, () => (form.formState.isDirty ? form.getValues() : undefined));
  useEffect(() => {
    if (restored) form.reset(restored, { keepDefaultValues: true });
  }, [form, restored]);
  return restored !== undefined;
}

function problemCountOf(errors: FieldErrors<EditorValues>): number {
  const { json, ...fields } = errors;
  return Object.keys(fields).length + Object.keys(json ?? {}).length;
}
