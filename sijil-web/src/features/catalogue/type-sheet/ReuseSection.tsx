import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/shared/ui/states";
import { api, call, isApiError, type Schemas } from "@/shared/api";
import { canContributeToCatalogue, useSession } from "@/shared/session";
import { Button, Heading, Notice, Panel, TextAreaField } from "@/shared/ui";
import { queryKeys } from "@/shared/queryKeys";
import { QueryState } from "@/shared/QueryState";
import { useTypeReuses, type TypeSheet } from "@/shared/typeQueries";
import { useRefusedSubmit } from "@/shared/refusedSubmit";

export function ReuseSection({ sheet }: { sheet: TypeSheet }) {
  const reuses = useTypeReuses(sheet.code);
  return (
    <Panel className="flex flex-col gap-4">
      <Heading level={3}>Réutilisation</Heading>
      <QueryState query={reuses}>
        {({ items }) => <Reuses sheet={sheet} reuses={items} />}
      </QueryState>
    </Panel>
  );
}

function Reuses({ sheet, reuses }: { sheet: TypeSheet; reuses: Schemas["Reuse"][] }) {
  const session = useSession();
  const mine = session.data?.domains[0];
  const canDeclare =
    canContributeToCatalogue(session.data) &&
    mine !== undefined &&
    mine !== sheet.ownerDomain &&
    !reuses.some((r) => r.domain === mine);
  return (
    <>
      {reuses.length === 0 ? (
        <p className="text-sm text-gray-900">Aucun autre parcours ne réutilise ce type.</p>
      ) : (
        <ul
          aria-label="Parcours qui réutilisent le type"
          className="list-disc ps-5 text-sm text-gray-900"
        >
          {reuses.map((r) => (
            <li key={r.domain}>
              <strong>{r.domain}</strong> : {r.purpose} (déclaré par {r.declaredBy}, le{" "}
              {r.declaredAt.slice(0, 10)})
            </li>
          ))}
        </ul>
      )}
      {canDeclare && <ReuseForm code={sheet.code} domain={mine} />}
    </>
  );
}

function ReuseForm({ code, domain }: { code: string; domain: string }) {
  const queryClient = useQueryClient();
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState<string>();
  const { container: formRef, refuse, summary: problemSummary } = useRefusedSubmit(error ? 1 : 0);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const declare = useMutation({
    mutationFn: (body: Schemas["NewReuse"]) =>
      call(
        api.POST("/api/document-types/{code}/reuses", {
          params: { path: { code }, header: { "Idempotency-Key": idempotencyKey } },
          body,
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.typeReuses(code) }),
  });
  if (declare.isSuccess) {
    return (
      <Notice tone="success" role="status" title="Réutilisation déclarée">
        Le parcours {domain} réutilise désormais ce type ; la déclaration est journalisée.
      </Notice>
    );
  }
  return (
    <form
      ref={formRef}
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const text = purpose.trim();
        if (text === "" || text.length > 500) {
          setError("Finalité obligatoire, 500 caractères au plus");
          refuse();
          return;
        }
        setError(undefined);
        declare.mutate({ purpose: text });
      }}
    >
      <TextAreaField
        label={`Finalité de la réutilisation par le parcours ${domain}`}
        description="Sans approbation : la responsabilité revient à votre parcours."
        required
        value={purpose}
        error={error}
        onChange={(e) => {
          setPurpose(e.currentTarget.value);
        }}
      />
      {problemSummary}
      <div>
        <Button type="submit" loading={declare.isPending}>
          Déclarer la réutilisation
        </Button>
      </div>
      {isApiError(declare.error) && <ErrorState error={declare.error} headingLevel={4} />}
    </form>
  );
}
