import { http, HttpResponse } from "msw";
import type { Definition, Schemas, TypeStatus } from "@/shared/api";
import {
  initialTypes,
  pendingChecksOf,
  SESSION,
  type MockType,
  type MockVersion,
} from "@/mocks/catalogue-data";

const DEFAULT_PAGE_SIZE = 20;
const CORRELATION = { "X-Correlation-Id": "demo-correlation-id" };
const TYPE = "/api/document-types/:code";
const VERSION = `${TYPE}/versions/:version`;

type Params = Record<string, string | readonly string[] | undefined>;

export class TypeStub {
  types: MockType[] = initialTypes();
  session: Schemas["Session"] = SESSION;
  typeListRequests: URLSearchParams[] = [];

  typeHandlers() {
    return [
      http.get("/api/document-types", ({ request }) => this.list(new URL(request.url))),
      http.post("/api/document-types", async ({ request }) =>
        withKey(request, async () => this.createType((await request.json()) as Schemas["NewType"])),
      ),
      http.get(TYPE, ({ params }) => this.published(String(params["code"]))),
      http.get(`${TYPE}/versions`, ({ params }) => this.versions(String(params["code"]))),
      http.post(`${TYPE}/versions`, ({ params, request }) =>
        withKey(request, () => this.newVersion(String(params["code"]))),
      ),
      http.get(VERSION, ({ params }) =>
        this.withVersion(params, (t, v) => HttpResponse.json(editable(t, v))),
      ),
      http.put(VERSION, async ({ params, request }) => {
        const update = (await request.json()) as Schemas["DraftUpdate"];
        return this.withVersion(params, (t, v) => this.save(t, v, ifMatch(request), update));
      }),
      http.post(`${VERSION}/submissions`, ({ params, request }) =>
        this.withVersion(params, (t, v) => this.submit(t, v, ifMatch(request))),
      ),
      http.post(`${VERSION}/reviews`, async ({ params, request }) => {
        const body = (await request.json()) as Schemas["Review"];
        return this.withVersion(params, (t, v) => this.review(t, v, ifMatch(request), body));
      }),
      http.get(`${TYPE}/reuses`, ({ params }) => {
        const type = this.findType(String(params["code"]));
        return type ? HttpResponse.json({ items: type.reuses }) : notFound();
      }),
      http.post(`${TYPE}/reuses`, async ({ params, request }) =>
        withKey(request, async () =>
          this.reuse(String(params["code"]), (await request.json()) as Schemas["NewReuse"]),
        ),
      ),
    ];
  }

  findType(code: string): MockType | undefined {
    return this.types.find((t) => t.code === code);
  }

  private list(url: URL) {
    const query = url.searchParams;
    this.typeListRequests.push(query);
    const q = query.get("q")?.toLowerCase();
    const status = query.get("status") as TypeStatus | null;
    const matching = this.types
      .flatMap((t) => {
        const version = status ? t.versions.find((v) => v.status === status) : t.versions[0];
        return version ? [summary(t, version)] : [];
      })
      .filter((t) => !query.get("domain") || t.ownerDomain === query.get("domain"))
      .filter((t) => !query.get("family") || t.family === query.get("family"))
      .filter((t) => !q || t.code.toLowerCase().includes(q) || t.label?.toLowerCase().includes(q))
      .sort((a, b) => a.code.localeCompare(b.code));
    const size = Number(query.get("size") ?? DEFAULT_PAGE_SIZE);
    const start = Number(query.get("cursor") ?? "0");
    const hasMore = start + size < matching.length;
    return HttpResponse.json<Schemas["TypePage"]>({
      items: matching.slice(start, start + size),
      page: { size, hasMore, nextCursor: hasMore ? String(start + size) : null },
    });
  }

  private published(code: string) {
    const type = this.findType(code);
    const version = type?.versions.find((v) => v.status === "PUBLISHED");
    if (!type || !version) return notFound();
    return HttpResponse.json(typeVersion(type, version), {
      headers: { ETag: etagOf(type, version) },
    });
  }

  private versions(code: string) {
    const type = this.findType(code);
    if (!type) return notFound();
    return HttpResponse.json<Schemas["TypeVersionList"]>({
      items: type.versions.map((v) => typeVersion(type, v)),
    });
  }

  private withVersion(params: Params, then: (type: MockType, version: MockVersion) => Response) {
    const type = this.findType(String(params["code"]));
    const version = type?.versions.find((v) => v.version === Number(params["version"]));
    if (!type || !version) return notFound();
    return then(type, version);
  }

  private save(
    type: MockType,
    draft: MockVersion,
    match: string | null,
    update: Schemas["DraftUpdate"],
  ) {
    if (!this.session.domains.includes(type.ownerDomain)) return problem(403, "Accès refusé");
    if (draft.status !== "DRAFT") return problem(409, "Version non modifiable");
    if (match !== etagOf(type, draft)) return problem(412, "Version modifiée entre-temps");
    const labels = update.definition["labels"] as { fr?: unknown } | undefined;
    if (typeof labels?.fr !== "string" || labels.fr.trim() === "") {
      return problem(422, "Définition invalide", [{ field: "/labels/fr", code: "REQUIRED" }]);
    }
    draft.definition = update.definition;
    draft.revision += 1;
    return HttpResponse.json(editable(type, draft));
  }

  private submit(type: MockType, draft: MockVersion, match: string | null) {
    if (draft.status !== "DRAFT") return problem(409, "Version qui n'est pas un brouillon");
    if (match !== etagOf(type, draft)) return problem(412, "Version modifiée entre-temps");
    const errors = pendingChecksOf(draft.definition);
    if (errors.length > 0) return problem(422, "Contrôles en échec", errors);
    draft.status = "IN_REVIEW";
    draft.submittedBy = this.session.user;
    draft.revision += 1;
    return HttpResponse.json({ ...editable(type, draft), pendingChecks: [] });
  }

  private review(
    type: MockType,
    version: MockVersion,
    match: string | null,
    body: Schemas["Review"],
  ) {
    if (!this.session.roles.includes("catalogue-reviewer")) return problem(403, "Accès refusé");
    if (version.submittedBy === this.session.user) {
      return problem(403, "Vous ne pouvez pas revoir une version que vous avez soumise");
    }
    if (version.status !== "IN_REVIEW") return problem(409, "Version qui n'est plus en revue");
    if (match !== etagOf(type, version)) return problem(412, "Version modifiée entre-temps");
    if (body.decision === "APPROVE") {
      version.status = "PUBLISHED";
      version.effectiveFrom = body.effectiveFrom ?? null;
    } else {
      version.status = "DRAFT";
      version.reviewReason = body.reason ?? null;
    }
    version.reviewedBy = this.session.user;
    version.revision += 1;
    return HttpResponse.json({ ...editable(type, version), pendingChecks: [] });
  }

  private reuse(code: string, body: Schemas["NewReuse"]) {
    const type = this.findType(code);
    if (!type) return notFound();
    const domain = this.session.domains[0];
    if (!domain || !this.session.roles.includes("catalogue-contributor")) {
      return problem(403, "Accès refusé");
    }
    if (type.ownerDomain === domain) return problem(422, "Type de votre parcours");
    if (type.reuses.some((r) => r.domain === domain)) {
      return problem(409, "Ce parcours réutilise déjà ce type");
    }
    const reuse: Schemas["Reuse"] = {
      domain,
      purpose: body.purpose,
      declaredBy: this.session.user,
      declaredAt: new Date().toISOString(),
    };
    type.reuses.push(reuse);
    return HttpResponse.json(reuse, { status: 201 });
  }

  private createType(body: Schemas["NewType"]) {
    if (this.findType(body.code)) return problem(409, "Ce code existe déjà");
    const domain = body.referentDomain ?? this.session.domains[0] ?? "";
    if (!this.session.domains.includes(domain)) return problem(403, "Accès refusé");
    const type: MockType = {
      code: body.code,
      family: null,
      ownerDomain: domain,
      referentDomain: domain,
      versions: [blankDraft(1, body.definition)],
      reuses: [],
    };
    this.types.push(type);
    return HttpResponse.json(editable(type, type.versions[0] as MockVersion), { status: 201 });
  }

  private newVersion(code: string) {
    const type = this.findType(code);
    const current = type?.versions[0];
    if (!type || !current) return notFound();
    if (!canContribute(this.session, type.ownerDomain)) return problem(403, "Accès refusé");
    if (["DRAFT", "SUBMITTED", "IN_REVIEW"].includes(current.status)) {
      return problem(409, "Un brouillon est déjà en cours");
    }
    const draft = blankDraft(current.version + 1, current.definition);
    type.versions.unshift(draft);
    return HttpResponse.json(editable(type, draft), { status: 201 });
  }
}

function canContribute(session: Schemas["Session"], domain: string) {
  return session.roles.includes("catalogue-contributor") && session.domains.includes(domain);
}

function label(version: MockVersion): string | undefined {
  const labels = version.definition["labels"] as { fr?: string } | undefined;
  return labels?.fr;
}

function summary(type: MockType, shown: MockVersion): Schemas["TypeSummary"] {
  const { version, status, effectiveFrom, submittedBy, reviewedBy } = shown;
  return {
    code: type.code,
    label: label(shown) ?? null,
    family: type.family,
    ownerDomain: type.ownerDomain,
    referentDomain: type.referentDomain,
    latest: { version, status, effectiveFrom, submittedBy, reviewedBy },
  };
}

export function etagOf(type: MockType, version: MockVersion): string {
  return `"${type.code}-${String(version.version)}-${String(version.revision)}"`;
}

function typeVersion(type: MockType, version: MockVersion): Schemas["TypeVersion"] {
  return {
    code: type.code,
    version: version.version,
    status: version.status,
    family: type.family,
    ownerDomain: type.ownerDomain,
    referentDomain: type.referentDomain,
    effectiveFrom: version.effectiveFrom,
    submittedBy: version.submittedBy,
    reviewedBy: version.reviewedBy,
    reviewReason: version.reviewReason,
    definition: version.definition,
  };
}

function editable(type: MockType, version: MockVersion): Schemas["EditableTypeVersion"] {
  return {
    ...typeVersion(type, version),
    etag: etagOf(type, version),
    pendingChecks: version.status === "DRAFT" ? pendingChecksOf(version.definition) : [],
  };
}

function blankDraft(version: number, definition: Definition): MockVersion {
  return {
    version,
    status: "DRAFT",
    effectiveFrom: null,
    submittedBy: null,
    reviewedBy: null,
    reviewReason: null,
    definition: structuredClone(definition),
    revision: 0,
  };
}

function ifMatch(request: Request) {
  return request.headers.get("If-Match");
}

async function withKey(request: Request, write: () => Response | Promise<Response>) {
  const key = request.headers.get("Idempotency-Key") ?? "";
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(key)) {
    return problem(400, "Clé d'idempotence (Idempotency-Key) obligatoire", [
      { field: "Idempotency-Key", code: "REQUIRED" },
    ]);
  }
  return write();
}

function notFound() {
  return problem(404, "Type inconnu");
}

export function problem(status: number, title: string, errors?: { field: string; code: string }[]) {
  return HttpResponse.json(
    {
      type: "about:blank",
      title,
      status,
      correlationId: CORRELATION["X-Correlation-Id"],
      errors,
    },
    {
      status,
      headers: { "Content-Type": "application/problem+json", ...CORRELATION },
    },
  );
}
