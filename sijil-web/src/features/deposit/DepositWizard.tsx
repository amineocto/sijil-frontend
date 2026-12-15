import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import { channelsOf, sendFile, useUploadKeys } from "@/shared/deposit";
import { UploadError } from "@/shared/upload";
import { fieldsOf, toMetadata, type MetadataField } from "@/shared/metadata";
import { MutationError } from "@/shared/MutationError";
import { QueryState } from "@/shared/QueryState";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { isVipDomainMember, useSession } from "@/shared/session";
import { usePublishedType } from "@/shared/typeQueries";
import type { PublishedType } from "@/shared/types";
import { Button, Panel, ProgressBar } from "@/shared/ui";
import { BUTTON_ROW } from "@/shared/ui/focus";
import { merged, serverProblems } from "@/shared/validation";
import { DepositOutcome } from "@/features/deposit/DepositOutcome";
import { FileStep, InfoStep, Review, TypeStep } from "@/features/deposit/StepFields";
import {
  firstStepWithProblems,
  localProblems,
  problemsOfStep,
  stepIndex,
  STEPS,
  stepOfField,
  type StepId,
} from "@/features/deposit/depositSteps";
import { Stepper } from "@/features/deposit/Stepper";
import { useDepositInput } from "@/features/deposit/useDepositInput";

type Focus = "heading" | "invalid";

const OTHER_FIELD_LABELS: Record<string, string> = { documentType: "Type de document" };

function namesOf(fields: MetadataField[]): string[] {
  return fields.map((f) => f.name);
}

export function DepositWizard() {
  const { input, change } = useDepositInput();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState<StepId[]>([]);
  const [move, setMove] = useState<{ count: number; focus: Focus }>({ count: 0, focus: "heading" });
  const keys = useUploadKeys(file);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const go = (step: StepId, focus: Focus = "heading") => {
    change({ step });
    setMove((m) => ({ count: m.count + 1, focus }));
  };
  const vipMember = isVipDomainMember(useSession().data);
  const deposit = useMutation({
    mutationFn: async ({ type, channel }: { type: PublishedType; channel: string }) => {
      if (!file) throw new Error("Choisissez un fichier.");
      const session = await sendFile(type, file, keys.session, channel, setProgress);
      return call(
        api.POST("/api/documents", {
          params: { header: { "Idempotency-Key": keys.document } },
          body: {
            uploadSession: session,
            parties: [{ kind: input.partyType, id: input.partyId.trim(), role: "HOLDER" }],
            metadata: toMetadata(fieldsOf(type.definition.metadataSchema), input.values),
            ...(vipMember && input.vip && { vip: true }),
          },
        }),
      );
    },
    onError: (error, { type }) => {
      if (error instanceof UploadError) keys.renewSession();
      const refused = isApiError(error) ? Object.keys(serverProblems(error.errorsByField())) : [];
      const step = firstStepWithProblems(
        refused,
        namesOf(fieldsOf(type.definition.metadataSchema)),
      );
      if (step && step !== "relecture") go(step, "invalid");
      else setMove((m) => ({ count: m.count + 1, focus: "invalid" }));
    },
  });
  useEffect(() => {
    if (move.count === 0) return;
    const invalid =
      move.focus === "invalid"
        ? panel.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')
        : null;
    (invalid ?? heading.current)?.focus();
  }, [move]);

  if (deposit.data) {
    return (
      <DepositOutcome
        id={deposit.data.id}
        holder={{ type: input.partyType, id: input.partyId.trim() }}
        onResume={() => {
          setFile(null);
          deposit.reset();
          go("fichier");
        }}
      />
    );
  }
  const server = isApiError(deposit.error) ? serverProblems(deposit.error.errorsByField()) : {};
  const index = stepIndex(input.step);
  const frame = (type: PublishedType | undefined) => {
    const fields = fieldsOf(type?.definition.metadataSchema);
    const names = namesOf(fields);
    const channels = type ? channelsOf(type) : [];
    const channel = channels.includes(input.channel) ? input.channel : (channels[0] ?? "");
    const local = localProblems(type, fields, input, file);
    const ofStep = problemsOfStep(local, input.step, names);
    const serverHere = problemsOfStep(server, input.step, names);
    const errors = shown.includes(input.step) ? merged(ofStep, serverHere) : serverHere;
    const next = () => {
      if (input.step !== "relecture") {
        go(STEPS[index + 1]?.id ?? "relecture");
        return;
      }
      const blocking = firstStepWithProblems(Object.keys(local), names);
      if (blocking && type) {
        setShown(STEPS.map((s) => s.id));
        go(blocking, "invalid");
      } else if (type) deposit.mutate({ type, channel });
    };
    const elsewhere = Object.entries(server).filter(
      ([field]) => stepOfField(field, names) === "relecture",
    );
    return (
      <StepForm
        key={input.step}
        step={input.step}
        problemCount={Object.keys(ofStep).length}
        onCheck={() => {
          setShown((s) => (s.includes(input.step) ? s : [...s, input.step]));
        }}
        onNext={next}
        onBack={
          index > 0
            ? () => {
                go(STEPS[index - 1]?.id ?? "type");
              }
            : undefined
        }
        pending={deposit.isPending}
        notice={
          (Object.keys(serverHere).length > 0 || input.step === "relecture") && (
            <MutationError error={deposit.error} title="Dépôt refusé">
              {Object.keys(serverHere).length > 0 && (
                <span>Les champs concernés sont signalés.</span>
              )}
              {input.step === "relecture" && elsewhere.length > 0 && (
                <ul className="list-disc ps-5">
                  {elsewhere.map(([field, messages]) => (
                    <li key={field}>
                      {OTHER_FIELD_LABELS[field] ?? "Autre information"} : {messages.join(", ")}
                    </li>
                  ))}
                </ul>
              )}
            </MutationError>
          )
        }
      >
        {input.step === "type" && <TypeStep input={input} change={change} errors={errors} />}
        {type && input.step === "fichier" && (
          <FileStep
            type={type}
            channels={channels}
            channel={channel}
            change={change}
            file={file}
            onFile={setFile}
            errors={errors}
          />
        )}
        {input.step === "informations" && (
          <InfoStep fields={fields} input={input} change={change} errors={errors} />
        )}
        {type && input.step === "relecture" && (
          <Review
            type={type}
            fields={fields}
            input={input}
            channel={channel}
            file={file}
            onEdit={(step) => {
              go(step);
            }}
          />
        )}
        {deposit.isPending && <ProgressBar value={progress} label="Envoi du fichier" />}
      </StepForm>
    );
  };
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Stepper
        current={input.step}
        onGo={(step) => {
          go(step);
        }}
      />
      <Panel aria-labelledby="etape-du-depot">
        <div ref={panel} className="flex flex-col gap-5">
          <h2
            id="etape-du-depot"
            ref={heading}
            tabIndex={-1}
            className="text-lg font-semibold text-gray-900 focus:outline-none"
          >
            Étape {index + 1} sur {STEPS.length} · {STEPS[index]?.title}
          </h2>
          {input.step === "type" || !input.code ? (
            frame(undefined)
          ) : (
            <TypedStep code={input.code}>{frame}</TypedStep>
          )}
        </div>
      </Panel>
    </div>
  );
}

function TypedStep({
  code,
  children,
}: {
  code: string;
  children: (type: PublishedType) => ReactNode;
}) {
  const type = usePublishedType(code);
  return <QueryState query={type}>{children}</QueryState>;
}

function StepForm({
  step,
  problemCount,
  onCheck,
  onNext,
  onBack,
  pending,
  notice,
  children,
}: {
  step: StepId;
  problemCount: number;
  onCheck: () => void;
  onNext: () => void;
  onBack: (() => void) | undefined;
  pending: boolean;
  notice: ReactNode;
  children: ReactNode;
}) {
  const { container, refuse, summary } = useRefusedSubmit(problemCount);
  const last = step === "relecture";
  return (
    <form
      ref={container}
      aria-label={`Dépôt : ${STEPS[stepIndex(step)]?.title ?? ""}`}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onCheck();
        if (problemCount === 0 || last) onNext();
        else refuse();
      }}
    >
      {children}
      {summary}
      {notice}
      <div className={BUTTON_ROW}>
        <Button type="submit" loading={last && pending}>
          {last ? "Déposer" : "Suivant"}
        </Button>
        {onBack && (
          <Button variant="secondary" onClick={onBack} disabled={pending}>
            Précédent
          </Button>
        )}
      </div>
    </form>
  );
}
