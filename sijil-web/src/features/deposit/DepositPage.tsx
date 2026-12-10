import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router";
import { EmptyState, LoadingState } from "@/shared/ui/states";
import { api, call } from "@/shared/api";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";
import { Page, Section } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { canContribute, useSession } from "@/shared/session";
import type { Items, TypeSummary } from "@/shared/types";
import { SelectField, TextField } from "@/shared/ui";
import { queryKeys } from "@/shared/queryKeys";
import { useFolderTrail } from "@/features/deposit/folderTrail";
import { DepositForm } from "@/features/deposit/DepositForm";
import { matchingTypes, typeOptions } from "@/features/deposit/typeOptions";

const CHOSEN_TYPE_DRAFT = "depot-type";

const STEPS = [
  "Choisissez le type de document : il fixe les informations demandées.",
  "Renseignez ses informations et son titulaire.",
  "Envoyez le fichier : il est contrôlé avant tout usage.",
  "Antivirus, format et intégrité sont vérifiés ; le document devient consultable dès son admission.",
];

export function DepositPage() {
  const session = useSession();
  const trail = useFolderTrail();
  const { key } = useLocation();

  if (session.isPending) return <LoadingState />;
  if (!canContribute(session.data)) {
    return (
      <Page title="Déposer un document">
        <EmptyState
          title="Dépôt réservé aux contributeurs"
          description="Votre profil ne permet pas de déposer de document."
        />
      </Page>
    );
  }
  return (
    <Page
      title="Déposer un document"
      breadcrumb={trail}
      subtitle="Le document est d'abord contrôlé (antivirus, format, intégrité), puis devient consultable."
      width="wide"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Deposit key={key} />
        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <Section title="Comment se passe un dépôt">
            <ol className="flex flex-col gap-3 text-sm text-gray-700">
              {STEPS.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-orange-700">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Section>
        </aside>
      </div>
    </Page>
  );
}

function Deposit() {
  const [code, setCode] = useState<string | null>(() => {
    const draft = takeDraft(CHOSEN_TYPE_DRAFT);
    return typeof draft === "string" ? draft : null;
  });
  useDraftKeeper(CHOSEN_TYPE_DRAFT, () => code);
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Section title="1 · Type de document">
        <TypeChoice code={code} onChoose={setCode} />
      </Section>
      {code && <DepositForm key={code} code={code} />}
    </div>
  );
}

function TypeChoice({
  code,
  onChoose,
}: {
  code: string | null;
  onChoose: (code: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const types = useQuery({
    queryKey: queryKeys.publishedTypes,
    queryFn: () => call(api.GET("/api/document-types")) as unknown as Promise<Items<TypeSummary>>,
  });
  return (
    <QueryState query={types}>
      {({ items }) =>
        items.length === 0 ? (
          <EmptyState
            title="Aucun type de document disponible"
            description="Le catalogue ne propose encore aucun type en vigueur : un type devient déposable une fois approuvé en revue."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
            <TextField
              type="search"
              label="Chercher un type"
              description="Par libellé ou par famille."
              value={search}
              onChange={(e) => {
                setSearch(e.currentTarget.value);
              }}
            />
            <SelectField
              label="Type de document"
              required
              placeholder="Choisir un type de document"
              options={typeOptions(
                matchingTypes(items, search).concat(
                  items.filter((t) => t.code === code && !matchingTypes(items, search).includes(t)),
                ),
              )}
              value={code ?? ""}
              onChange={(e) => {
                onChoose(e.currentTarget.value || null);
              }}
            />
          </div>
        )
      }
    </QueryState>
  );
}
