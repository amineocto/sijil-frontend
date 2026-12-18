import { useEffect, useRef, useState } from "react";
import { FilePreview } from "@/shared/FilePreview";
import { useLeaveGuard } from "@/shared/leaveGuard";
import { useDomainLabel } from "@/shared/domains";
import { useSession } from "@/shared/session";
import { usePublishedTypesByCode } from "@/shared/typeQueries";
import { Button, ConfirmDialog, Muted } from "@/shared/ui";
import {
  HOLDER_FIELD,
  holderProblems,
  pieceProblems,
  statusOf,
  type Piece,
} from "@/features/deposit/batch";
import { HolderBanner } from "@/features/deposit/HolderBanner";
import { PieceForm } from "@/features/deposit/PieceForm";
import { PieceQueue } from "@/features/deposit/PieceQueue";
import { Follow } from "@/features/deposit/ReceptionFollow";
import { useBatch } from "@/features/deposit/useBatch";
import { useBatchDeposit } from "@/features/deposit/useBatchDeposit";

function depositLabel(ready: number): string {
  if (ready === 0) return "Aucune pièce prête";
  return ready === 1 ? "Déposer la pièce prête" : `Déposer les ${String(ready)} pièces prêtes`;
}

function visibleErrors(piece: Piece, problems: Record<string, string>, attempted: boolean) {
  return Object.fromEntries(
    Object.entries(problems)
      .filter(([field]) => attempted || field === "file" || piece.serverErrors?.[field])
      .map(([field, message]) => [field, [message]]),
  );
}

export function BatchDeposit() {
  const batch = useBatch();
  const session = useSession();
  const domainLabel = useDomainLabel();
  const types = usePublishedTypesByCode(batch.pieces.flatMap((p) => (p.code ? [p.code] : [])));
  const [holderRefusal, setHolderRefusal] = useState<string>();
  const deposit = useBatchDeposit(batch.holder, batch.update, setHolderRefusal);
  const [attempted, setAttempted] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const holderZone = useRef<HTMLDivElement>(null);
  const blocker = useLeaveGuard(
    batch.pieces.some((p) => p.status !== "deposited"),
    { samePath: true },
  );

  const typeOf = (piece: Piece) => (piece.code ? types[piece.code] : undefined);
  const shown = batch.pieces.map((p) => ({ ...p, status: statusOf(p, typeOf(p)) }));
  const ready = shown.filter((p) => p.status === "ready");
  const index = shown.findIndex((p) => p.id === batch.selected);
  const current = shown[index];
  const holderError =
    (attempted ? holderProblems(batch.holder)[HOLDER_FIELD] : undefined) ?? holderRefusal;

  useEffect(() => {
    if (focusTick > 0)
      holderZone.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [focusTick]);

  const holderIsValid = () => {
    setAttempted(true);
    if (!holderRefusal && Object.keys(holderProblems(batch.holder)).length === 0) return true;
    setFocusTick((t) => t + 1);
    return false;
  };
  const send = async (pieces: Piece[]) => {
    if (deposit.pending || !holderIsValid()) return;
    const outcomes = await deposit.run(
      pieces.flatMap((piece) => {
        const type = typeOf(piece);
        return type ? [{ piece, type }] : [];
      }),
    );
    const stuck = outcomes.find((o) => o.status !== "deposited");
    if (stuck) batch.select(stuck.id);
  };
  const depositReady = () => {
    setAttempted(true);
    if (ready.length > 0) void send(ready);
  };
  const go = (step: number) => {
    const target = shown[index + step];
    if (target) batch.select(target.id);
  };
  const latestDeposit = useRef(depositReady);
  useEffect(() => {
    latestDeposit.current = depositReady;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        latestDeposit.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div ref={holderZone}>
        <HolderBanner
          holder={batch.holder}
          fromFolder={batch.fromFolder}
          parcours={(session.data?.domains ?? []).map(domainLabel).join(" / ")}
          count={batch.pieces.length}
          {...(holderError && { error: holderError })}
          locked={
            deposit.pending ||
            batch.pieces.some((p) => p.status === "sending" || p.status === "deposited")
          }
          onChange={(patch) => {
            setHolderRefusal(undefined);
            batch.setHolder(patch);
          }}
        />
      </div>
      <div className="grid gap-5 xl:grid-cols-[18rem_minmax(0,1fr)_24rem]">
        <PieceQueue
          pieces={shown}
          selected={batch.selected}
          duplicates={batch.duplicates}
          onAdd={batch.add}
          onSelect={batch.select}
          onRemove={deposit.pending ? undefined : batch.remove}
          onResend={(id) => {
            const piece = batch.pieces.find((p) => p.id === id);
            if (piece) void send([piece]);
          }}
        />
        <section aria-label="Aperçu" className="flex min-w-0 flex-col gap-3">
          <h2 className="text-base font-semibold text-gray-900">
            {current ? `Aperçu · ${current.file.name}` : "Aperçu"}
          </h2>
          {current ? (
            <FilePreview file={current.file} />
          ) : (
            <Muted>Ajoutez des fichiers pour les voir ici.</Muted>
          )}
        </section>
        <section aria-label="Informations de la pièce" className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-gray-900">Informations de la pièce</h2>
          {current?.status === "deposited" && current.documentId ? (
            <Follow id={current.documentId} />
          ) : current ? (
            <form
              aria-label={`Pièce ${current.file.name}`}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                go(1);
              }}
              className="flex flex-col gap-5"
            >
              <fieldset disabled={current.status === "sending"} className="contents">
                <PieceForm
                  piece={current}
                  type={typeOf(current)}
                  errors={visibleErrors(
                    current,
                    pieceProblems(current, typeOf(current)),
                    attempted,
                  )}
                  onChange={(patch) => {
                    batch.update(current.id, patch);
                  }}
                  onType={(code) => {
                    void batch.chooseType(current.id, code);
                  }}
                />
              </fieldset>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  disabled={index <= 0}
                  onClick={() => {
                    go(-1);
                  }}
                >
                  Pièce précédente
                </Button>
                <Button type="submit" variant="secondary" disabled={index >= shown.length - 1}>
                  Pièce suivante
                </Button>
              </div>
            </form>
          ) : (
            <Muted>Choisissez une pièce dans la file.</Muted>
          )}
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
        <Muted>
          Entrée : pièce suivante · Ctrl Entrée : déposer · Échap : fermer l&apos;aperçu agrandi
        </Muted>
        <Button disabled={ready.length === 0} loading={deposit.pending} onClick={depositReady}>
          {depositLabel(ready.length)}
        </Button>
      </div>
      {blocker.state === "blocked" && (
        <ConfirmDialog
          title="Quitter le dépôt ?"
          confirmLabel="Quitter"
          cancelLabel="Rester sur le dépôt"
          danger
          onConfirm={() => {
            blocker.proceed();
          }}
          onCancel={() => {
            blocker.reset();
          }}
        >
          Les pièces non déposées seront perdues.
        </ConfirmDialog>
      )}
    </div>
  );
}
