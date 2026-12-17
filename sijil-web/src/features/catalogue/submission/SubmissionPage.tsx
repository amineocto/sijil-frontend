import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ErrorState } from "@/shared/ui/states";
import { api, call, isApiError } from "@/shared/api";
import { useDraft, type EditableTypeVersion } from "@/shared/typeQueries";
import { STATUS_LABELS } from "@/features/catalogue/shared/labels";
import { Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { ChecksByRubric, type Check } from "@/features/catalogue/shared/pendingChecks";
import { Button, Notice, Panel, TextLink } from "@/shared/ui";
import { NoDraft } from "@/features/catalogue/shared/NoDraft";
import { queryKeys } from "@/shared/queryKeys";

import { typeName } from "@/features/catalogue/shared/typeName";
export function SubmissionPage() {
  const code = useParams()["code"] ?? "";
  const editor = useDraft(code);
  return (
    <Page
      title={`Soumission du type ${editor.data ? typeName(editor.data.definition, code) : code}`}
      subtitle="Contrôles automatiques de la version, puis envoi en revue : personne ne publie seul son propre travail."
      width="wide"
    >
      <QueryState query={editor} notFound={<NoDraft code={code} />}>
        {(data) => <Submission draft={data} />}
      </QueryState>
    </Page>
  );
}

function Submission({ draft }: { draft: EditableTypeVersion }) {
  const queryClient = useQueryClient();
  const [attempted, setAttempted] = useState(false);
  const submit = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/document-types/{code}/versions/{version}/submissions", {
          params: {
            path: { code: draft.code, version: draft.version },
            header: { "If-Match": draft.etag ?? "" },
          },
        }),
      ),
    onSuccess: (submitted) => {
      queryClient.setQueryData(queryKeys.draft(draft.code), submitted);
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogueType(draft.code) });
    },
  });

  if (submit.isSuccess) {
    return (
      <Notice tone="success" role="status" title="Version soumise à la revue">
        La version {submit.data.version} est à l&apos;état « {STATUS_LABELS[submit.data.status]} ».{" "}
        <TextLink to={`/catalogue/types/${draft.code}`}>Retour à la fiche</TextLink>
      </Notice>
    );
  }
  if (draft.status !== "DRAFT") {
    return (
      <Notice tone="info" title="Rien à soumettre" role="note">
        La version {draft.version} est à l&apos;état « {STATUS_LABELS[draft.status]} ».
      </Notice>
    );
  }
  const failures = isApiError(submit.error) && submit.error.status === 422 ? submit.error : null;
  const pending = draft.pendingChecks;
  return (
    <Panel className="flex flex-col gap-4">
      <ol
        aria-label="Ce qui se passe à la soumission"
        className="flex list-decimal flex-col gap-1 ps-5 text-sm text-gray-900"
      >
        <li>
          Sijil contrôle la version {draft.version} : les champs marqués * sont remplis, aucune
          valeur n&apos;est provisoire et les parcours qui déposent ce type sont actifs.
        </li>
        <li>
          Si tout est bon, la version part en revue : un réviseur du catalogue l&apos;approuve ou
          demande des modifications. Personne ne publie seul son propre travail.
        </li>
        <li>Une fois approuvée, la version est publiée et le type devient déposable.</li>
      </ol>
      <p className="text-sm text-gray-700">
        La soumission ne contrôle pas les jeux d&apos;exigences, c&apos;est-à-dire les pièces
        attendues dans un dossier : ils se gèrent dans{" "}
        <TextLink to="/catalogue/exigences">l&apos;écran Exigences</TextLink>.
      </p>
      {attempted && pending.length > 0 && (
        <section aria-label="À compléter avant la soumission">
          <Notice tone="warning" title="À compléter avant la soumission" role="note">
            <ChecksByRubric checks={pending} action={(rubric) => tabLink(draft.code, rubric)} />
          </Notice>
        </section>
      )}
      <div>
        <Button
          onClick={() => {
            setAttempted(true);
            if (pending.length === 0) submit.mutate();
          }}
          loading={submit.isPending}
        >
          Lancer les contrôles et soumettre
        </Button>
      </div>
      {failures && <CheckResults errors={failures.fieldErrors} code={draft.code} />}
      {isApiError(submit.error) && submit.error.status === 412 && (
        <Notice tone="danger" title="Le brouillon a été modifié entre-temps">
          Rechargez la page avant de soumettre.
        </Notice>
      )}
      {isApiError(submit.error) && ![412, 422].includes(submit.error.status) && (
        <ErrorState error={submit.error} headingLevel={3} />
      )}
    </Panel>
  );
}

function tabLink(code: string, rubric: { id: string; label: string }) {
  return (
    <TextLink to={`/catalogue/types/${code}/brouillon?rubrique=${rubric.id}`}>
      Compléter l&apos;onglet {rubric.label}
    </TextLink>
  );
}

function CheckResults({ errors, code }: { errors: readonly Check[]; code: string }) {
  return (
    <Notice tone="danger" title="Contrôles en échec" role="alert">
      <ChecksByRubric checks={errors} action={(rubric) => tabLink(code, rubric)} />
    </Notice>
  );
}
