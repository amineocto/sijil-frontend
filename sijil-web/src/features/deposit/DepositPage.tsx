import { useLocation } from "react-router";
import { EmptyState, LoadingState } from "@/shared/ui/states";
import { Page } from "@/shared/ui/page";
import { canContribute, useSession } from "@/shared/session";
import { useFolderTrail } from "@/features/deposit/folderTrail";
import { BatchDeposit } from "@/features/deposit/BatchDeposit";

export function DepositPage() {
  const session = useSession();
  const trail = useFolderTrail();
  const { key } = useLocation();

  if (session.isPending) return <LoadingState />;
  if (!canContribute(session.data)) {
    return (
      <Page title="Déposer des pièces">
        <EmptyState
          title="Dépôt réservé aux contributeurs"
          description="Votre profil ne permet pas de déposer de document."
        />
      </Page>
    );
  }
  return (
    <Page
      title="Déposer des pièces"
      breadcrumb={trail}
      subtitle="Ajoutez plusieurs fichiers pour un même titulaire : chaque pièce est contrôlée, puis devient consultable."
      width="wide"
    >
      <BatchDeposit key={key} />
    </Page>
  );
}
