import { useEffect, useRef, useState, type ReactNode } from "react";

export function ProblemSummary({ count, problems = [] }: { count: number; problems?: string[] }) {
  if (count === 0) return null;
  return (
    <div role="alert" className="flex flex-col gap-1 text-sm font-medium text-red-700">
      <p>
        {count === 1 ? "1 champ à corriger" : `${String(count)} champs à corriger`} : rien n&apos;a
        été envoyé.
      </p>
      {problems.length > 0 && (
        <ul className="list-disc ps-5 font-normal">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function useRefusedSubmit<Container extends HTMLElement = HTMLFormElement>(
  problemCount: number,
  problems: string[] = [],
): { container: React.RefObject<Container | null>; refuse: () => void; summary: ReactNode } {
  const container = useRef<Container>(null);
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals > 0) focusFirstInvalidField(container.current);
  }, [refusals]);
  return {
    container,
    refuse: () => {
      setRefusals((count) => count + 1);
    },
    summary: refusals > 0 ? <ProblemSummary count={problemCount} problems={problems} /> : null,
  };
}

function focusFirstInvalidField(container: HTMLElement | null) {
  container?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
