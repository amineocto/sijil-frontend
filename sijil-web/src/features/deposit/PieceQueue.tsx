import type { DragEvent } from "react";
import { formatSize } from "@/shared/labels";
import { Button } from "@/shared/ui";
import { FOCUS_RING } from "@/shared/ui/focus";
import { CloseIcon } from "@/shared/ui/icons";
import { IconButton } from "@/shared/ui/IconButton";
import type { Piece, PieceStatus } from "@/features/deposit/batch";

export const STATUS_LABELS: Record<PieceStatus, string> = {
  incomplete: "À compléter",
  ready: "Prête",
  sending: "Envoi…",
  deposited: "Déposée",
  refused: "Refusée",
};

const STATUS_TONES: Record<PieceStatus, string> = {
  incomplete: "bg-gray-100 text-gray-700",
  ready: "bg-green-50 text-green-800",
  sending: "bg-blue-50 text-blue-800",
  deposited: "bg-green-50 text-green-800",
  refused: "bg-red-50 text-red-800",
};

function DropZone({ onAdd }: { onAdd: (files: File[]) => void }) {
  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    onAdd([...event.dataTransfer.files]);
  };
  return (
    <div
      role="presentation"
      onDragOver={(event) => {
        event.preventDefault();
      }}
      onDrop={drop}
    >
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-gray-300 px-3 py-5 text-center text-sm text-gray-700 focus-within:border-orange-700 ${FOCUS_RING}`}
      >
        <span>
          <strong className="text-orange-700">Glissez vos fichiers ici</strong> ou parcourez
        </span>
        <span className="text-xs text-gray-600">PDF, PNG, JPEG · plusieurs à la fois</span>
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(event) => {
            onAdd([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = "";
          }}
        />
      </label>
    </div>
  );
}

const FIXED: readonly PieceStatus[] = ["sending", "deposited"];

function PieceRow({
  piece,
  selected,
  onSelect,
  onResend,
  onRemove,
}: {
  piece: Piece;
  selected: boolean;
  onSelect: (id: string) => void;
  onResend: (id: string) => void;
  onRemove: ((id: string) => void) | undefined;
}) {
  const refused = piece.status === "refused";
  const removable = onRemove && !FIXED.includes(piece.status);
  return (
    <li
      className={`flex flex-col rounded-lg border ${refused ? "border-red-200 bg-red-50" : selected ? "border-orange-700 bg-orange-50" : "border-gray-200 bg-white hover:border-gray-400"}`}
    >
      <div className="flex items-start">
        <button
          type="button"
          aria-current={selected ? "true" : undefined}
          onClick={() => {
            onSelect(piece.id);
          }}
          className={`flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 rounded-lg p-3 text-start ${FOCUS_RING}`}
        >
          <span className="text-sm font-semibold break-all text-gray-900">
            {piece.file.name}{" "}
            <span className="font-normal text-gray-600">· {formatSize(piece.file.size)}</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONES[piece.status]}`}
          >
            {STATUS_LABELS[piece.status]}
          </span>
        </button>
        {removable && (
          <IconButton
            label={`Retirer ${piece.file.name}`}
            className="m-1 size-8"
            onClick={() => {
              onRemove(piece.id);
            }}
          >
            <CloseIcon className="size-4" />
          </IconButton>
        )}
      </div>
      {refused && (
        <div className="flex flex-col gap-2 px-3 pb-3">
          <p role="alert" className="flex flex-col gap-1 text-sm text-red-800">
            <span>{piece.refusal}</span>
            {piece.reference && <span>Référence de l&apos;incident : {piece.reference}</span>}
          </p>
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                onResend(piece.id);
              }}
            >
              Renvoyer ce fichier
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function PieceQueue({
  pieces,
  selected,
  duplicates,
  onAdd,
  onSelect,
  onResend,
  onRemove,
}: {
  pieces: Piece[];
  selected: string | undefined;
  duplicates: string[];
  onAdd: (files: File[]) => void;
  onSelect: (id: string) => void;
  onResend: (id: string) => void;
  onRemove?: ((id: string) => void) | undefined;
}) {
  return (
    <section aria-labelledby="pieces-a-deposer" className="flex flex-col gap-3">
      <h2 id="pieces-a-deposer" className="text-base font-semibold text-gray-900">
        Pièces à déposer
      </h2>
      <DropZone onAdd={onAdd} />
      {duplicates.length > 0 && (
        <p role="status" className="text-sm text-gray-700">
          {duplicates.map((name) => `${name} est déjà dans la file.`).join(" ")}
        </p>
      )}
      {pieces.length > 0 && (
        <ul aria-label="Pièces à déposer" className="flex flex-col gap-2">
          {pieces.map((piece) => (
            <PieceRow
              key={piece.id}
              piece={piece}
              selected={piece.id === selected}
              onSelect={onSelect}
              onResend={onResend}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
