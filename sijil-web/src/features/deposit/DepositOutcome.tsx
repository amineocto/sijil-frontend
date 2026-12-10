import { Follow } from "@/features/deposit/ReceptionFollow";
import { folderPath } from "@/shared/paths";
import type { PartyType } from "@/shared/types";
import { Button, ButtonLink, TextLink } from "@/shared/ui";
import { Section } from "@/shared/ui/page";

export function DepositOutcome({
  id,
  holder,
  onResume,
}: {
  id: string;
  holder: { type: PartyType; id: string };
  onResume: () => void;
}) {
  const another = `/depot?${new URLSearchParams({ partyType: holder.type, partie: holder.id }).toString()}`;
  return (
    <Section title="Suivi du dépôt">
      <Follow id={id}>
        {(status) =>
          status === "TECHNICALLY_REJECTED" ? (
            <Button variant="secondary" onClick={onResume}>
              Reprendre la saisie
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <ButtonLink to={another} variant="secondary">
                Déposer une autre pièce pour ce titulaire
              </ButtonLink>
              <TextLink to={folderPath(holder.type, holder.id)}>Voir le dossier</TextLink>
            </div>
          )
        }
      </Follow>
    </Section>
  );
}
