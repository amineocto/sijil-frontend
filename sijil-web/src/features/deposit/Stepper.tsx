import { STEPS, stepIndex, type StepId } from "@/features/deposit/depositSteps";
import { FOCUS_RING } from "@/shared/ui/focus";

const DOT = "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold";

export function Stepper({ current, onGo }: { current: StepId; onGo: (step: StepId) => void }) {
  const here = stepIndex(current);
  return (
    <nav aria-label="Étapes du dépôt">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STEPS.map((step, index) => {
          const label = `${String(index + 1)} · ${step.title}`;
          if (index < here) {
            return (
              <li key={step.id}>
                <button
                  type="button"
                  aria-label={`Revenir à l'étape ${String(index + 1)} : ${step.title}`}
                  className={`flex w-full items-center gap-2 rounded-lg text-start text-sm font-medium text-orange-700 hover:underline ${FOCUS_RING}`}
                  onClick={() => {
                    onGo(step.id);
                  }}
                >
                  <span className={`${DOT} bg-orange-700 text-white`} aria-hidden="true">
                    ✓
                  </span>
                  <span>{label}</span>
                </button>
              </li>
            );
          }
          return (
            <li
              key={step.id}
              aria-current={index === here ? "step" : undefined}
              className={`flex items-center gap-2 text-sm ${index === here ? "font-semibold text-gray-900" : "text-gray-600"}`}
            >
              <span
                className={`${DOT} ${index === here ? "border-2 border-orange-700 text-orange-700" : "border border-gray-300 text-gray-600"}`}
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
