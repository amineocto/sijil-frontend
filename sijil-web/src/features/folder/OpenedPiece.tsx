import { Link } from "react-router";
import { DocumentSheet } from "@/features/document/DocumentPage";
import type { Access } from "@/shared/access";
import { Button, Panel } from "@/shared/ui";

export function OpenedPiece({
  id,
  title,
  access,
  onPrevious,
  onNext,
  onClose,
}: {
  id: string;
  title: string;
  access: Access;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  onClose: () => void;
}) {
  return (
    <section aria-label="Pièce ouverte" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {onPrevious && (
          <Button variant="secondary" size="sm" onClick={onPrevious}>
            Précédente
          </Button>
        )}
        {onNext && (
          <Button variant="secondary" size="sm" onClick={onNext}>
            Suivante
          </Button>
        )}
        <Link
          to={`/documents/${id}`}
          className="text-sm font-semibold text-orange-700 hover:text-orange-800 hover:underline"
        >
          Plein écran
        </Link>
        <span className="ms-auto">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Fermer
          </Button>
        </span>
      </div>
      <DocumentSheet key={id} id={id} title={title} access={access} />
    </section>
  );
}

export function NoOpenedPiece() {
  return (
    <Panel className="flex min-h-48 items-center justify-center text-sm text-gray-600">
      Choisissez une pièce pour l&apos;afficher
    </Panel>
  );
}
