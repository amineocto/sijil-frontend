import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import { statusLabel } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import type { Reception } from "@/shared/types";
import { Button, Notice, TextLink, type Tone } from "@/shared/ui";

export const RECEPTION_POLL_MS = 2000;
export const receptionFollow = { maxPolls: 120 };

const RECEPTION_TONES: Record<string, Tone> = {
  ACTIF: "success",
  EN_QUARANTAINE: "info",
};

export function Follow({ id }: { id: string }) {
  const client = useQueryClient();
  const reception = useQuery({
    queryKey: ["reception", id],
    queryFn: () =>
      call(
        api.GET("/api/documents/{id}/reception", { params: { path: { id } } }),
      ) as unknown as Promise<Reception>,
    refetchInterval: (query) =>
      query.state.status !== "error" &&
      query.state.dataUpdateCount < receptionFollow.maxPolls &&
      (query.state.data?.status === "EN_QUARANTAINE" || !query.state.data)
        ? RECEPTION_POLL_MS
        : false,
    retry: false,
  });
  const polls = client.getQueryState(["reception", id])?.dataUpdateCount ?? 0;
  return (
    <QueryState query={reception}>
      {(r) =>
        r.status === "EN_QUARANTAINE" && polls >= receptionFollow.maxPolls ? (
          <Notice tone="warning" title="Contrôle plus long que prévu" role="status">
            <div className="flex flex-col gap-3">
              <span>
                Le document est bien reçu ; son contrôle n'est pas encore terminé. Il sera
                consultable dès son admission.
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={reception.isFetching}
                  onClick={() => {
                    void reception.refetch();
                  }}
                >
                  Vérifier à nouveau
                </Button>
                <TextLink to={`/documents/${id}`}>Ouvrir la fiche</TextLink>
              </div>
            </div>
          </Notice>
        ) : (
          <Notice
            tone={RECEPTION_TONES[r.status] ?? "danger"}
            title={statusLabel(r.status)}
            role="status"
          >
            {r.status === "EN_QUARANTAINE" && "Document reçu : contrôle en cours…"}
            {r.status === "ACTIF" && (
              <TextLink to={`/documents/${id}`}>Ouvrir le document</TextLink>
            )}
            {r.status === "REJETE_TECHNIQUE" &&
              "Le fichier n'a pas passé le contrôle (format, antivirus ou empreinte)."}
          </Notice>
        )
      }
    </QueryState>
  );
}
