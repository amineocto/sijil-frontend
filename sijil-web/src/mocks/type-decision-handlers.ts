import { http, HttpResponse } from "msw";
import type { Schemas } from "@/shared/api";
import type { DocumentView } from "@/shared/types";

type Entry = Schemas["TypeChangeEntry"];
type Revision = Schemas["MetadataRevision"];

const LABELS: Record<string, string> = {
  CIN: "Carte d'identité nationale",
  PASSPORT: "Passeport",
};

export interface TypeDecisionStore {
  documents: DocumentView[];
  revisions: Record<string, Revision[]>;
  typeChanges: Record<string, Entry[]>;
}

function refusal(status: number, code?: string) {
  return HttpResponse.json(
    { type: `https://errors.sijil/${String(status)}`, title: "Refus", status, code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

function revisionOf(store: TypeDecisionStore, id: string) {
  return store.revisions[id]?.length ?? 1;
}

function nextRevision(store: TypeDecisionStore, d: DocumentView, reason: string) {
  const revisions = (store.revisions[d.id] ??= [
    { number: 1, metadata: d.metadata, reason: null, author: "T00002", revisedAt: d.createdAt },
  ]);
  revisions.push({
    number: revisions.length + 1,
    metadata: d.metadata,
    reason,
    author: "T00002",
    revisedAt: new Date().toISOString(),
  });
  return revisions.length;
}

function record(
  store: TypeDecisionStore,
  d: DocumentView,
  entry: Omit<Entry, "author" | "changedAt">,
) {
  (store.typeChanges[d.id] ??= []).push({
    ...entry,
    author: "T00002",
    changedAt: new Date().toISOString(),
  });
}

function decided(d: DocumentView) {
  delete d.verification;
  d.validityStatus = "VALID";
}

export function typeDecisionHandlers(store: TypeDecisionStore) {
  const target = (id: unknown, ifMatch: string | null) => {
    const d = store.documents.find((x) => x.id === id);
    if (!d) return refusal(404);
    if (!ifMatch) return refusal(428);
    if (ifMatch !== `"v${String(revisionOf(store, d.id))}"`) return refusal(412);
    return d;
  };
  return [
    http.get("/api/documents/:id/type-changes", ({ params }) =>
      HttpResponse.json({ items: [...(store.typeChanges[String(params["id"])] ?? [])].reverse() }),
    ),
    http.post("/api/documents/:id/type-confirmations", ({ params, request }) => {
      if (!request.headers.get("Idempotency-Key")) return refusal(428);
      const d = target(params["id"], request.headers.get("If-Match"));
      if (d instanceof Response) return d;
      if (!d.verification) return refusal(422, "not-to-verify");
      decided(d);
      const revision = nextRevision(store, d, "Confirmation du type");
      const code = d.documentType.code;
      record(store, d, {
        revision,
        kind: "CONFIRMATION",
        typeBefore: code,
        typeAfter: code,
        sensitivityBefore: d.sensitivity,
        sensitivityAfter: d.sensitivity,
        reason: null,
      });
      return HttpResponse.json(
        { documentId: d.id, documentType: code, revision },
        { headers: { ETag: `"v${String(revision)}"` } },
      );
    }),
    http.post("/api/documents/:id/type-changes", async ({ params, request }) => {
      const d = target(params["id"], request.headers.get("If-Match"));
      if (d instanceof Response) return d;
      const body = (await request.json()) as Schemas["TypeChangeRequest"];
      const before = d.documentType.code;
      d.documentType = {
        code: body.documentType,
        label: LABELS[body.documentType] ?? body.documentType,
      };
      d.metadata = body.metadata ?? d.metadata;
      decided(d);
      const revision = nextRevision(store, d, body.reason);
      record(store, d, {
        revision,
        kind: "CHANGE",
        typeBefore: before,
        typeAfter: body.documentType,
        sensitivityBefore: d.sensitivity,
        sensitivityAfter: d.sensitivity,
        reason: body.reason,
      });
      return HttpResponse.json(
        {
          documentId: d.id,
          documentType: body.documentType,
          typeVersion: 1,
          sensitivity: d.sensitivity,
          revision,
        },
        { headers: { ETag: `"v${String(revision)}"` } },
      );
    }),
  ];
}
