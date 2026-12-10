import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { CompletenessResultView } from "@/features/completeness/CompletenessResultView";
import { EvaluationForm } from "@/features/completeness/EvaluationForm";
import { evaluate } from "@/features/completeness/completeness";
import { RequirementSetStateTag } from "@/shared/ui/stateTags";
import { api, call, type Schemas } from "@/shared/api";
import { Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { canContributeToCatalogue, canReview, useSession } from "@/shared/session";
import { Button, ConfirmDialog, Heading, Notice, Panel, TextField } from "@/shared/ui";
import { describeField, problemList } from "@/features/catalogue/requirements/requirementProblems";
import { RequirementSetForm } from "@/features/catalogue/requirements/RequirementSetForm";
import {
  cleaned,
  NEW_REQUIREMENT,
  problemsOf,
  type Definition,
} from "@/features/catalogue/requirements/requirementSet";
import { CODE_HINT, idProblem, UPPER_CODE } from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { MutationError } from "@/shared/MutationError";
import { REQUIREMENT_SETS_KEY } from "@/shared/requirementSets";

type RequirementSet = Schemas["RequirementSet"];

const TEMPLATE: Definition = { label: "", requirements: [NEW_REQUIREMENT] };

interface NewVersionSource {
  code: string;
  definition: Definition;
}

interface EditorLocationState {
  notice?: string;
  newVersionOf?: NewVersionSource;
}

function useEditorLocationState(): EditorLocationState {
  const state: unknown = useLocation().state;
  return typeof state === "object" && state !== null ? state : {};
}

export function NewRequirementSetPage() {
  const { newVersionOf } = useEditorLocationState();
  return <Editor set={undefined} source={newVersionOf} />;
}

export function RequirementSetEditorPage() {
  const { code = "", version = "" } = useParams();
  const set = useQuery({
    queryKey: ["requirement-set", code, version],
    queryFn: () =>
      call(
        api.GET("/api/requirement-sets/{code}/versions/{version}", {
          params: { path: { code, version: Number(version) } },
        }),
      ),
  });
  return (
    <QueryState query={set}>{(data) => <Editor key={data.etag ?? ""} set={data} />}</QueryState>
  );
}

function Editor({
  set,
  source,
}: {
  set: RequirementSet | undefined;
  source?: NewVersionSource | undefined;
}) {
  const session = useSession();
  const navigate = useNavigate();
  const { notice } = useEditorLocationState();
  const queries = useQueryClient();
  const [code, setCode] = useState(set?.code ?? source?.code ?? "");
  const [definition, setDefinition] = useState<Definition>(
    set?.definition ?? source?.definition ?? TEMPLATE,
  );
  const opened = (saved: RequirementSet, message: string) => {
    void navigate(`/catalogue/exigences/${saved.code}/versions/${String(saved.version)}`, {
      replace: true,
      state: { notice: message },
    });
  };
  const [checked, setChecked] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const draft = set === undefined || set.status === "DRAFT";
  const editable = draft && canContributeToCatalogue(session.data, set?.domain);
  const choosesCode = set === undefined && source === undefined;
  const codeProblem = choosesCode ? idProblem(code, UPPER_CODE, { hint: CODE_HINT }) : undefined;
  const problems = problemList(codeProblem, problemsOf(definition));
  const valid = problems.length === 0;
  const {
    container: editorRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit<HTMLDivElement>(problems.length, problems);

  const save = useMutation({
    mutationFn: (d: Definition) =>
      set === undefined
        ? call(
            api.POST("/api/requirement-sets", {
              params: { header: { "Idempotency-Key": key } },
              body: { code, definition: d },
            }),
          )
        : call(
            api.PUT("/api/requirement-sets/{code}/versions/{version}", {
              params: {
                path: { code: set.code, version: set.version },
                header: { "If-Match": set.etag ?? "" },
              },
              body: { definition: d },
            }),
          ),
    onSuccess: (saved) => {
      setHasUnsavedChanges(false);
      void queries.invalidateQueries({ queryKey: REQUIREMENT_SETS_KEY });
      opened(saved, "Brouillon enregistré.");
      void queries.invalidateQueries({ queryKey: ["requirement-set"] });
    },
  });
  const publish = useMutation({
    mutationFn: (s: RequirementSet) =>
      call(
        api.POST("/api/requirement-sets/{code}/versions/{version}/publication", {
          params: {
            path: { code: s.code, version: s.version },
            header: { "If-Match": s.etag ?? "" },
          },
        }),
      ),
    onSuccess: (published) => {
      opened(published, "Version publiée.");
      void queries.invalidateQueries({ queryKey: ["requirement-set"] });
      void queries.invalidateQueries({ queryKey: REQUIREMENT_SETS_KEY });
    },
  });
  const simulate = useMutation({ mutationFn: evaluate });
  const [confirmingPublication, setConfirmingPublication] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  return (
    <Page
      title={
        set
          ? `Jeu ${set.code}, version ${String(set.version)}`
          : source
            ? `Nouvelle version du jeu ${source.code}`
            : "Nouveau jeu d'exigences"
      }
      subtitle={set && <RequirementSetStateTag status={set.status} />}
      width="wide"
    >
      <div
        data-editor-layout
        className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start"
      >
        <Panel className="flex min-w-0 flex-col gap-4">
          <div ref={editorRef} className="flex flex-col gap-4">
            {choosesCode && (
              <TextField
                label="Code du jeu"
                description="Majuscules, chiffres et _ ; par exemple HOME_LOAN_INDIVIDUAL"
                required
                maxLength={64}
                error={checked ? codeProblem : undefined}
                value={code}
                onChange={(event) => {
                  setCode(event.currentTarget.value.toUpperCase());
                }}
              />
            )}
            <RequirementSetForm
              value={definition}
              onChange={(next) => {
                setDefinition(next);
                setHasUnsavedChanges(true);
              }}
              readOnly={!editable}
              showErrors={checked}
            />
          </div>
          {problemSummary}
          {notice && (
            <Notice tone="success" role="status">
              {notice}
            </Notice>
          )}
          <MutationError
            error={save.error}
            title="Enregistrement refusé"
            describeField={describeField}
          />
          <MutationError
            error={publish.error}
            title="Publication refusée"
            describeField={describeField}
          />
          <div className="flex flex-wrap gap-3">
            {editable && (
              <Button
                loading={save.isPending}
                onClick={() => {
                  setChecked(true);
                  if (valid) save.mutate(cleaned(definition));
                  else refuse();
                }}
              >
                Enregistrer le brouillon
              </Button>
            )}
            {set?.status === "DRAFT" && canReview(session.data) && (
              <Button
                variant="secondary"
                loading={publish.isPending}
                disabled={hasUnsavedChanges}
                onClick={() => {
                  setConfirmingPublication(true);
                }}
              >
                Publier
              </Button>
            )}
            {set?.status === "PUBLISHED" && canContributeToCatalogue(session.data, set.domain) && (
              <Button
                variant="secondary"
                onClick={() => {
                  void navigate("/catalogue/exigences/nouveau", {
                    state: { newVersionOf: { code: set.code, definition: set.definition } },
                  });
                }}
              >
                Nouvelle version
              </Button>
            )}
          </div>
          {set?.status === "DRAFT" && canReview(session.data) && hasUnsavedChanges && (
            <p className="text-sm text-gray-600">
              Enregistrez le brouillon avant de publier : la publication porte sur la version
              enregistrée.
            </p>
          )}
          {confirmingPublication && set && (
            <ConfirmDialog
              title={`Publier la version ${String(set.version)} du jeu ${set.code} ?`}
              confirmLabel="Publier la version"
              pending={publish.isPending}
              onCancel={() => {
                setConfirmingPublication(false);
              }}
              onConfirm={() => {
                setConfirmingPublication(false);
                publish.mutate(set);
              }}
            >
              Une version publiée ne se modifie plus : elle s&apos;applique aux évaluations de
              complétude du parcours {set.domain} et remplace la version publiée précédente.
            </ConfirmDialog>
          )}
        </Panel>
        {canContributeToCatalogue(session.data) && (
          <section aria-label="Simulateur" className="xl:sticky xl:top-20">
            <Panel className="flex flex-col gap-4">
              <Heading level={3}>Simulateur</Heading>
              <p className="text-sm text-gray-600">
                Essayez le jeu tel qu&apos;il est saisi, sans l&apos;enregistrer, sur un dossier.
              </p>
              <EvaluationForm
                submitLabel="Simuler"
                pending={simulate.isPending}
                onSubmit={(evaluation) => {
                  simulate.mutate({ definition: cleaned(definition), ...evaluation });
                }}
              />
              <MutationError
                error={simulate.error}
                title="Simulation impossible"
                describeField={describeField}
              />
              {simulate.data && <CompletenessResultView result={simulate.data} />}
            </Panel>
          </section>
        )}
      </div>
    </Page>
  );
}
