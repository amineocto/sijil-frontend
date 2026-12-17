import { useNavigate } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { DataTable, Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { canContributeToCatalogue, useSession } from "@/shared/session";
import { ButtonLink, TextLink } from "@/shared/ui";
import { RequirementSetStateTag } from "@/shared/ui/stateTags";
import { useRequirementSets } from "@/shared/requirementSets";

export function RequirementSetsPage() {
  const session = useSession();
  const sets = useRequirementSets();
  const navigate = useNavigate();
  return (
    <Page
      title="Exigences documentaires"
      subtitle="Les pièces attendues pour un dossier, par parcours ; un simulateur montre ce qui manquerait à un client."
      actions={
        canContributeToCatalogue(session.data) && (
          <ButtonLink to="/catalogue/exigences/nouveau">Nouveau jeu d&apos;exigences</ButtonLink>
        )
      }
    >
      <QueryState query={sets}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState
              title="Aucun jeu d'exigences"
              description="Un jeu d'exigences liste les pièces attendues pour un dossier d'un parcours ; la complétude des dossiers s'évalue avec les jeux publiés."
              {...(canContributeToCatalogue(session.data)
                ? {
                    action: (
                      <ButtonLink to="/catalogue/exigences/nouveau">
                        Créer un jeu d&apos;exigences
                      </ButtonLink>
                    ),
                  }
                : {})}
            />
          ) : (
            <DataTable
              label="Dernière version de chaque jeu"
              rows={items}
              rowKey={(s) => s.code}
              rowAction={(s) => () => {
                void navigate(`/catalogue/exigences/${s.code}/versions/${String(s.version)}`);
              }}
              columns={[
                {
                  header: "Jeu",
                  cell: (s) => (
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold">{s.definition.label}</span>
                      <TextLink
                        to={`/catalogue/exigences/${s.code}/versions/${String(s.version)}`}
                        className="font-mono text-xs"
                      >
                        {s.code}
                      </TextLink>
                    </div>
                  ),
                },
                { header: "Parcours", cell: (s) => s.domain },
                {
                  header: "Version",
                  cell: (s) => (
                    <span className="flex items-center gap-2">
                      v{s.version}
                      <RequirementSetStateTag status={s.status} />
                    </span>
                  ),
                },
              ]}
              mobile={(s) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{s.definition.label}</span>
                    <TextLink
                      to={`/catalogue/exigences/${s.code}/versions/${String(s.version)}`}
                      className="font-mono text-xs"
                    >
                      {s.code}
                    </TextLink>
                    <span className="text-sm text-gray-600">{s.domain}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    v{s.version}
                    <RequirementSetStateTag status={s.status} />
                  </span>
                </div>
              )}
            />
          )
        }
      </QueryState>
    </Page>
  );
}
