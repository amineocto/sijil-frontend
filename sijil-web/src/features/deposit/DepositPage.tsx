import { useLocation } from "react-router";
import { EmptyState, LoadingState } from "@/shared/ui/states";
import { Page, Section } from "@/shared/ui/page";
import { canContribute, useSession } from "@/shared/session";
import { useFolderTrail } from "@/features/deposit/folderTrail";
import { DepositWizard } from "@/features/deposit/DepositWizard";

const STEPS = [
  "Choisissez le type de document : il fixe le fichier admis et les informations demandées.",
  "Choisissez le fichier, dans un format admis par le type.",
  "Renseignez ses informations et son titulaire.",
  "Relisez, puis déposez : antivirus, format et intégrité sont vérifiés, et le document devient consultable dès son admission.",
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
        <DepositWizard key={key} />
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
