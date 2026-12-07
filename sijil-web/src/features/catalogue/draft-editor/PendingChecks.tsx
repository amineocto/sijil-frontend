import { ChecksByRubric, type Check } from "@/features/catalogue/shared/pendingChecks";
import { Notice } from "@/shared/ui";

export function PendingChecks({
  checks,
  onOpen,
}: {
  checks: readonly Check[];
  onOpen: (rubricId: string) => void;
}) {
  if (checks.length === 0) {
    return <p className="text-sm text-gray-700">Rien ne manque : le brouillon peut être soumis.</p>;
  }
  return (
    <section aria-label="À compléter avant la soumission">
      <Notice tone="warning" title="À compléter avant la soumission" role="note">
        <p className="mb-2">
          Le brouillon peut rester incomplet ; ces points seront exigés à la soumission.
        </p>
        <ChecksByRubric
          checks={checks}
          action={(rubric) => (
            <button
              type="button"
              onClick={() => {
                onOpen(rubric.id);
                document.getElementById("rubriques")?.scrollIntoView({ block: "start" });
              }}
              className="text-sm font-semibold text-orange-800 underline underline-offset-2 hover:text-orange-900"
            >
              Ouvrir l&apos;onglet {rubric.label}
            </button>
          )}
        />
      </Notice>
    </section>
  );
}
