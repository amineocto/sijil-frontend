import { http, HttpResponse } from "msw";
import { CatalogueStub } from "@/mocks/catalogue-handlers";
import { CIN, CONTRIBUTOR, dueDate, initialDocuments } from "@/mocks/data";
import { typeDecisionHandlers } from "@/mocks/type-decision-handlers";
import type { Schemas } from "@/shared/api";
import type { Session } from "@/shared/session";
import type { DocumentView, Party } from "@/shared/types";

const PARTY_KINDS = { CUSTOMER: true, PERSON: true, ACCOUNT: true };
const CORRELATION = { "X-Correlation-Id": "demo-correlation-id" };
const PDF = "%PDF-1.7 démonstration";

export const UPLOAD_URL = "https://stockage.example.test/quarantine/objet";
export const VIP_DOMAIN = "private-banking";

export const UPLOAD_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "PUT",
  "Access-Control-Allow-Headers": "*",
};

type Revision = Schemas["MetadataRevision"];

function problem(
  status: number,
  detail: string,
  errors?: { field: string; code: string }[],
  code?: string,
) {
  return HttpResponse.json(
    {
      type: `https://errors.sijil/${String(status)}`,
      title: "Refus",
      status,
      detail,
      code,
      errors,
    },
    { status, headers: { "Content-Type": "application/problem+json", ...CORRELATION } },
  );
}

export class SijilStub extends CatalogueStub {
  override session: Session = CONTRIBUTOR;
  documents: DocumentView[] = initialDocuments();
  revisions: Record<string, Revision[]> = {};
  pending: Record<string, number> = {};
  deleted: string[] = [];
  typeChanges: Record<string, Schemas["TypeChangeEntry"][]> = {};

  override reset() {
    Object.assign(this, new SijilStub());
  }

  override handlers() {
    return [
      http.get("/api/session", () => HttpResponse.json(this.session)),
      http.get("/api/document-types/:code", ({ params }) =>
        params["code"] === "CIN" ? HttpResponse.json(CIN) : undefined,
      ),
      ...super.handlers(),
      ...typeDecisionHandlers(this),
      http.post("/api/completeness-evaluations", async ({ request }) =>
        HttpResponse.json(completeness((await request.json()) as CompletenessRequest)),
      ),
      http.get("/api/documents", ({ request }) => {
        const url = new URL(request.url);
        const party = url.searchParams.get("partyId");
        const items = this.visible().filter((d) => d.parties.some((p) => p.id === party));
        return HttpResponse.json({ items, page: { size: 20, hasMore: false } });
      }),
      http.get("/api/documents/:id", ({ params, request }) =>
        this.read(String(params["id"]), request, (d) =>
          HttpResponse.json(d, { headers: { ETag: `"v${String(this.revision(d.id))}"` } }),
        ),
      ),
      http.get("/api/documents/:id/versions", ({ params, request }) =>
        this.read(String(params["id"]), request, (d) =>
          HttpResponse.json({
            items: [
              {
                number: d.currentVersion,
                receivedAt: d.createdAt,
                status: "ACTIVE",
                current: true,
                mediaType: d.content.mediaType,
                size: d.content.size,
                sha256: d.content.sha256,
              },
            ],
          }),
        ),
      ),
      http.get("/api/documents/:id/metadata-revisions", ({ params, request }) =>
        this.read(String(params["id"]), request, (d) =>
          HttpResponse.json({ items: this.revisionsOf(d) }),
        ),
      ),
      http.get("/api/documents/:id/usages", ({ params, request }) =>
        this.read(String(params["id"]), request, () => HttpResponse.json({ items: [] })),
      ),
      http.get("/api/documents/:id/preview", ({ params, request }) =>
        this.read(
          String(params["id"]),
          request,
          () => new HttpResponse(PDF, { headers: { "Content-Type": "application/pdf" } }),
        ),
      ),
      http.get("/api/search", ({ request }) => {
        const url = new URL(request.url);
        const q = (url.searchParams.get("q") ?? "").toLowerCase();
        const party = url.searchParams.get("partyId");
        const items = this.visible()
          .filter((d) => party === null || d.parties.some((p) => p.id === party))
          .filter(
            (d) =>
              JSON.stringify(d.metadata).toLowerCase().includes(q) ||
              d.parties.some((p) => p.id.toLowerCase() === q) ||
              q === "carte",
          )
          .map(searchDocument);
        return HttpResponse.json({
          items,
          page: { size: 20, hasMore: false, total: items.length },
        });
      }),
      http.get("/api/documents/:id/reception", ({ params }) =>
        this.reception(String(params["id"])),
      ),
      http.post("/api/upload-sessions", () =>
        HttpResponse.json(
          {
            id: crypto.randomUUID(),
            upload: { method: "PUT", url: UPLOAD_URL, headers: {} },
          },
          { status: 201 },
        ),
      ),
      http.options(UPLOAD_URL, () => new HttpResponse(null, { status: 204, headers: UPLOAD_CORS })),
      http.put(UPLOAD_URL, () => new HttpResponse(null, { status: 200, headers: UPLOAD_CORS })),
      http.post("/api/documents", async ({ request }) =>
        this.create(
          (await request.json()) as {
            parties: Party[];
            metadata: Record<string, unknown>;
            vip?: boolean;
          },
        ),
      ),
      http.post("/api/documents/:id/versions", ({ params }) => {
        const d = this.find(String(params["id"]));
        if (!d) return problem(404, "Document inconnu.");
        d.currentVersion += 1;
        return HttpResponse.json(
          { documentId: d.id, version: d.currentVersion, status: "QUARANTINED" },
          { status: 202 },
        );
      }),
      http.post("/api/documents/:id/metadata-revisions", async ({ params, request }) =>
        withIdempotencyKey(request, async () =>
          this.revise(String(params["id"]), request.headers.get("If-Match"), await request.json()),
        ),
      ),
      http.post("/api/documents/:id/deletions", ({ params, request }) =>
        withIdempotencyKey(request, () => {
          const id = String(params["id"]);
          this.deleted.push(id);
          return HttpResponse.json(
            { documentId: id, status: "SOFT_DELETED", revision: this.revision(id) + 1 },
            { headers: { ETag: this.deletedETag(id) } },
          );
        }),
      ),
      http.get("/api/deleted-documents", ({ request }) => {
        if (!this.contributes()) return problem(403, "Rôle contributeur exigé.");
        const party = new URL(request.url).searchParams.get("partyId");
        const items = this.trash()
          .filter((d) => d.parties.some((p) => p.id === party))
          .map(asDeleted);
        return HttpResponse.json({ items, page: { size: 20, hasMore: false } });
      }),
      http.get("/api/deleted-documents/:id", ({ params }) => {
        if (!this.contributes()) return problem(403, "Rôle contributeur exigé.");
        const d = this.trash().find((t) => t.id === params["id"]);
        if (!d) return problem(404, "Document supprimé introuvable.");
        return HttpResponse.json(asDeleted(d), { headers: { ETag: this.deletedETag(d.id) } });
      }),
      http.post("/api/documents/:id/restorations", ({ params, request }) => {
        const id = String(params["id"]);
        if (!this.deleted.includes(id)) return problem(404, "Document supprimé introuvable.");
        if (request.headers.get("If-Match") !== this.deletedETag(id)) {
          return problem(412, "Révision périmée.");
        }
        this.deleted = this.deleted.filter((d) => d !== id);
        return HttpResponse.json({
          documentId: id,
          status: "ACTIVE",
          revision: this.revision(id) + 2,
        });
      }),
    ];
  }

  private visible() {
    return this.documents.filter(
      (d) =>
        !this.deleted.includes(d.id) &&
        !(d.id in this.pending) &&
        (!d.vip || this.session.vipDomainMember),
    );
  }

  private trash() {
    return this.documents.filter((d) => this.deleted.includes(d.id));
  }

  private contributes() {
    return this.session.roles.includes("sijil-contributor");
  }

  private deletedETag(id: string) {
    return `"v${String(this.revision(id) + 1)}-deleted"`;
  }

  private find(id: string) {
    return this.visible().find((d) => d.id === id);
  }

  private revision(id: string) {
    return this.revisions[id]?.length ?? 1;
  }

  private revisionsOf(d: DocumentView): Revision[] {
    return (
      this.revisions[d.id] ?? [
        { number: 1, metadata: d.metadata, reason: null, author: "T00002", revisedAt: d.createdAt },
      ]
    );
  }

  private read(id: string, request: Request, ok: (d: DocumentView) => Response) {
    const d = this.find(id);
    if (!d) return problem(404, "Document inconnu.");
    const purpose = request.headers.get("X-Access-Purpose");
    if (purpose && !/^[A-Z][A-Z_]{2,39}$/.test(purpose))
      return problem(400, "Finalité : code attendu.");
    if (!this.session.domains.includes(d.domain) && !purpose) {
      return problem(403, "Finalité (X-Access-Purpose) obligatoire pour un autre parcours.");
    }
    return ok(d);
  }

  private reception(id: string) {
    const polls = this.pending[id];
    if (polls === undefined) {
      const d = this.find(id);
      return d
        ? HttpResponse.json({
            id,
            status: "ACTIVE",
            lastVersion: 1,
            pendingVersion: false,
            revision: 2,
          })
        : problem(404, "Document inconnu.");
    }
    if (polls >= 1) {
      Reflect.deleteProperty(this.pending, id);
      return HttpResponse.json({
        id,
        status: "ACTIVE",
        lastVersion: 1,
        pendingVersion: false,
        revision: 2,
      });
    }
    this.pending[id] = polls + 1;
    return HttpResponse.json({
      id,
      status: "QUARANTINED",
      lastVersion: 1,
      pendingVersion: false,
      revision: 1,
    });
  }

  private create(body: { parties: Party[]; metadata: Record<string, unknown>; vip?: boolean }) {
    if (body.parties.some((p) => !(p.kind in PARTY_KINDS) || "type" in p)) {
      return problem(400, "Partie à nommer par sa nature (kind), sans l'ancien champ type.");
    }
    if (typeof body.metadata["documentNumber"] !== "string") {
      return problem(422, "Métadonnées invalides.", [
        { field: "metadata/documentNumber", code: "REQUIRED" },
      ]);
    }
    const id = crypto.randomUUID();
    this.documents.push({
      id,
      documentType: { code: "CIN", label: "Carte d'identité nationale" },
      typeVersion: 2,
      domain: this.session.domains[0] ?? "eer",
      lifecycleStatus: "ACTIVE",
      validityStatus: "VALID",
      ...dueDate(body.metadata),
      sensitivity: "SENSITIVE",
      currentVersion: 1,
      createdAt: new Date().toISOString(),
      parties: body.parties,
      metadata: body.metadata,
      content: { mediaType: "application/pdf", size: 1024, sha256: "0".repeat(64) },
      vip: body.vip === true,
    });
    this.pending[id] = 0;
    return HttpResponse.json(
      { id, status: "QUARANTINED", documentType: "CIN", typeVersion: 2, version: 1 },
      { status: 202 },
    );
  }

  private revise(id: string, ifMatch: string | null, body: unknown) {
    const d = this.find(id);
    if (!d) return problem(404, "Document inconnu.");
    if (ifMatch !== `"v${String(this.revision(id))}"`) return problem(412, "Révision périmée.");
    const { metadata, reason, vip } = body as Schemas["MetadataRevisionRequest"];
    const owner = this.session.domains.includes(d.domain);
    if (!owner && !(vip !== undefined && this.session.vipDomainMember)) {
      return problem(404, "Document inconnu.");
    }
    if (vip !== undefined && vip !== d.vip) {
      if (!this.session.vipDomainMember) {
        return problem(403, "Refus.", undefined, "vip-change-forbidden");
      }
      if (!reason?.trim()) {
        const errors = [{ field: "reason", code: "REQUIRED" }];
        return problem(400, "Motif.", errors, "vip-change-reason-required");
      }
      d.vip = vip;
    }
    const revisions = this.revisionsOf(d);
    if (owner) {
      d.metadata = { ...d.metadata, ...metadata };
      this.revisions[id] = [
        ...revisions,
        {
          number: revisions.length + 1,
          metadata: d.metadata,
          reason: reason ?? null,
          author: this.session.user,
          revisedAt: new Date().toISOString(),
        },
      ];
    } else if (Object.keys(metadata).length > 0) {
      return problem(404, "Document inconnu.");
    }
    return HttpResponse.json({
      documentId: id,
      metadataRevision: this.revisionsOf(d).length,
      revision: this.revision(id),
    });
  }
}

function searchDocument(d: DocumentView): Schemas["SearchDocument"] {
  return {
    id: `v360-${d.id}`,
    documentType: d.documentType,
    title: d.documentType.label,
    level: "CUSTOMER",
    parties: d.parties.map((p) => ({
      kind: p.kind === "PERSON" || p.kind === "ACCOUNT" ? p.kind : "CUSTOMER",
      id: p.id,
      role: p.role,
    })),
    createdAt: d.createdAt,
    expiresAt: null,
    lifecycleStatus: d.lifecycleStatus,
    validityStatus: d.validityStatus,
    sensitivity: d.sensitivity,
    content: { mediaType: d.content.mediaType, size: d.content.size },
    source: { system: "SIJIL", sijilId: d.id },
    version: d.currentVersion,
    links: { content: `/api/documents/${d.id}/preview` },
    vip: d.vip,
  };
}

function asDeleted(d: DocumentView): DocumentView {
  return { ...d, lifecycleStatus: "DELETED" };
}

async function withIdempotencyKey(
  request: Request,
  write: () => Response | Promise<Response>,
): Promise<Response> {
  if (!request.headers.get("Idempotency-Key")) {
    return problem(428, "Clé d'idempotence (Idempotency-Key) obligatoire.");
  }
  return write();
}

type CompletenessRequest = import("@/shared/completeness/completeness").CompletenessRequest;
type CompletenessResult = import("@/shared/completeness/completeness").CompletenessResult;

function sijilCandidate(sijilId: string, status: "VALID" | "TO_VERIFY") {
  return {
    id: `sijil-${sijilId}`,
    type: "CIN",
    source: "SIJIL",
    status,
    createdAt: "2026-11-12T09:30:00Z",
    expiresAt: null,
    sijilId,
  };
}

function completeness(request: CompletenessRequest): CompletenessResult {
  const date = request.evaluationDate ?? "2026-11-22";
  const parties = request.parties.map((party) => {
    const known = party.id === "P0012345";
    const state: CompletenessResult["requirements"][number]["parties"][number]["state"] = !known
      ? "MISSING"
      : date > "2031-03-10"
        ? "EXPIRED"
        : "SATISFIED";
    const folder = party.id === "CLI-42";
    return {
      party,
      state: folder ? ("INSUFFICIENT" as const) : state,
      required: 1,
      candidates: known
        ? [
            {
              id: "doc-cin-1",
              type: "CIN",
              source: "FILENET",
              status: "VALID" as const,
              createdAt: "2025-03-12T03:41:00Z",
              expiresAt: "2031-03-10",
              sijilId: null,
            },
          ]
        : [],
      excluded: folder
        ? [
            {
              candidate: sijilCandidate("2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11", "TO_VERIFY"),
              reason: "TYPE_TO_VERIFY" as const,
            },
          ]
        : [],
    };
  });
  return {
    requirementSet: request.requirementSet ?? "SIMULATION",
    version: request.requirementSet ? 1 : 0,
    evaluationDate: date,
    complete: parties.every((p) => p.state === "SATISFIED"),
    partial: false,
    hiddenByAccessPolicy: 0,
    requirements: [
      {
        id: "identite",
        label: "Pièce d'identité",
        anyOf: ["CIN", "PASSPORT"],
        reusable: true,
        parties,
      },
      ...(parties.some((p) => p.party.id === "CLI-42")
        ? [
            {
              id: "domicile",
              label: "Pièce d'identité vérifiée par l'agence",
              anyOf: ["CIN"],
              reusable: true,
              parties: parties.map((p) => ({
                party: p.party,
                state: "SATISFIED" as const,
                required: 1,
                candidates: [sijilCandidate("7b0e9f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "VALID")],
                excluded: [],
              })),
            },
          ]
        : []),
    ],
    toRequest: parties
      .filter((p) => p.state !== "SATISFIED")
      .map((p) => ({
        requirementId: "identite",
        party: p.party,
        anyOf: ["CIN", "PASSPORT"],
        state: p.state,
      })),
  };
}
