import { http, HttpResponse } from "msw";
import type { Schemas } from "@/shared/api";
import {
  initialRequirementSets,
  initialRetentionPolicies,
  initialSharing,
  initialTerms,
  DOMAIN,
  SESSION,
  initialTypes,
} from "@/mocks/catalogue-data";
import { problem, TypeStub } from "@/mocks/type-handlers";

const CORRELATION = { "X-Correlation-Id": "demo-correlation-id" };

const ACCESS_PURPOSES = [
  { code: "CLIENT_RELATIONSHIP", label: "Relation client", active: true },
  { code: "CREDIT_GRANTING", label: "Octroi de crédit", active: true },
  { code: "KYC", label: "Connaissance du client (KYC)", active: true },
];

export class CatalogueStub extends TypeStub {
  requirementSets: Schemas["RequirementSet"][] = initialRequirementSets();
  sharing: Schemas["TypeSharing"][] = initialSharing();
  terms: Schemas["MetadataTerm"][] = initialTerms();

  reset() {
    this.types = initialTypes();
    this.session = SESSION;
    this.requirementSets = initialRequirementSets();
    this.sharing = initialSharing();
    this.terms = initialTerms();
    this.typeListRequests = [];
  }

  handlers() {
    return [
      http.get("/api/domains", () => HttpResponse.json({ items: DOMAIN })),
      http.get("/api/access-purposes", () => HttpResponse.json({ items: ACCESS_PURPOSES })),
      http.get("/api/retention-policies", () =>
        HttpResponse.json({ items: initialRetentionPolicies() }),
      ),
      ...this.requirementHandlers(),
      ...this.sharingHandlers(),
      ...this.dictionaryHandlers(),
      ...this.typeHandlers(),
    ];
  }

  private dictionaryHandlers() {
    const dataOffice = () => this.session.roles.includes("catalogue-data-office");
    const forbidden = () =>
      HttpResponse.json(
        { status: 403, title: "Accès refusé", detail: "Rôle catalogue-data-office requis." },
        { status: 403, headers: CORRELATION },
      );
    const withEtag = (t: Schemas["MetadataTerm"]) => ({ ...t, etag: `"${String(t.revision)}"` });
    return [
      http.get("/api/metadata-terms", () =>
        HttpResponse.json({ items: [...this.terms].sort((a, b) => a.code.localeCompare(b.code)) }),
      ),
      http.get("/api/metadata-terms/:code", ({ params }) => {
        const found = this.terms.find((t) => t.code === params["code"]);
        return found
          ? HttpResponse.json(withEtag(found))
          : HttpResponse.json({ status: 404, title: "Terme inconnu" }, { status: 404 });
      }),
      http.post("/api/metadata-terms", async ({ request }) => {
        if (!dataOffice()) return forbidden();
        const body = (await request.json()) as Schemas["NewMetadataTerm"];
        if (this.terms.some((t) => t.code === body.code)) {
          return HttpResponse.json(
            { status: 409, title: "Conflit", detail: `Le terme ${body.code} existe déjà.` },
            { status: 409, headers: CORRELATION },
          );
        }
        const created: Schemas["MetadataTerm"] = {
          labelAr: null,
          labelEn: null,
          definition: null,
          maxLength: null,
          pattern: null,
          minimum: null,
          maximum: null,
          filenetProperty: null,
          values: [],
          ...body,
          status: "ACTIVE",
          revision: 0,
          updatedBy: this.session.user,
          updatedAt: new Date().toISOString(),
        };
        this.terms.push(created);
        return HttpResponse.json(withEtag(created), { status: 201 });
      }),
      http.put("/api/metadata-terms/:code", async ({ params, request }) => {
        if (!dataOffice()) return forbidden();
        const index = this.terms.findIndex((t) => t.code === params["code"]);
        const current = this.terms[index];
        if (!current) return HttpResponse.json({ status: 404, title: "Inconnu" }, { status: 404 });
        if (request.headers.get("If-Match") !== `"${String(current.revision)}"`) {
          return HttpResponse.json(
            { status: 412, title: "Modifié entre-temps", detail: "Rechargez le terme." },
            { status: 412, headers: CORRELATION },
          );
        }
        const body = (await request.json()) as Schemas["MetadataTermUpdate"];
        const changed: Schemas["MetadataTerm"] = {
          ...current,
          labelAr: null,
          labelEn: null,
          definition: null,
          maxLength: null,
          pattern: null,
          minimum: null,
          maximum: null,
          filenetProperty: null,
          values: [],
          ...body,
          revision: current.revision + 1,
          updatedBy: this.session.user,
          updatedAt: new Date().toISOString(),
        };
        this.terms[index] = changed;
        return HttpResponse.json(withEtag(changed));
      }),
    ];
  }

  private sharingHandlers() {
    const allowed = (domain: string) =>
      this.session.roles.includes("catalogue-domain-admin") &&
      this.session.domains.includes(domain);
    return [
      http.get("/api/domains/:domain/sharing", ({ params }) =>
        allowed(String(params["domain"]))
          ? HttpResponse.json({ items: this.sharing })
          : problem(403, "Accès refusé"),
      ),
      http.put("/api/domains/:domain/sharing/:code", async ({ params, request }) => {
        if (!allowed(String(params["domain"]))) return problem(403, "Accès refusé");
        const index = this.sharing.findIndex((s) => s.typeCode === params["code"]);
        if (index < 0) return problem(404, "Type non éligible");
        const decision = (await request.json()) as Schemas["TypeSharingRequest"];
        const updated: Schemas["TypeSharing"] = {
          typeCode: String(params["code"]),
          shared: decision.shared,
          decidedBy: this.session.user,
          decidedAt: new Date().toISOString(),
          reason: decision.reason ?? null,
        };
        this.sharing[index] = updated;
        return HttpResponse.json(updated);
      }),
    ];
  }

  private requirementHandlers() {
    const path = "/api/requirement-sets/:code/versions/:version";
    return [
      http.get("/api/requirement-sets", () =>
        HttpResponse.json({ items: this.requirementSets.map((s) => ({ ...s, etag: null })) }),
      ),
      http.get(path, ({ params }) => {
        const set = this.findSet(String(params["code"]), Number(params["version"]));
        return set ? HttpResponse.json(set) : problem(404, "Jeu d'exigences inconnu");
      }),
      http.post("/api/requirement-sets", async ({ request }) => {
        const body = (await request.json()) as {
          code: string;
          definition: Schemas["RequirementSetDefinition"];
        };
        const versions = this.requirementSets.filter((s) => s.code === body.code);
        if (versions.some((s) => s.status === "DRAFT"))
          return problem(409, "Ce jeu a déjà un brouillon");
        const set: Schemas["RequirementSet"] = {
          code: body.code,
          version: Math.max(0, ...versions.map((s) => s.version)) + 1,
          domain: this.session.domains[0] ?? "eer",
          status: "DRAFT",
          definition: body.definition,
          draftedBy: this.session.user,
          draftedAt: new Date().toISOString(),
          publishedBy: null,
          publishedAt: null,
          etag: '"1-0"',
        };
        this.requirementSets.push(set);
        return HttpResponse.json(set, { status: 201 });
      }),
      http.put(path, async ({ params, request }) => {
        const set = this.findSet(String(params["code"]), Number(params["version"]));
        if (!set) return problem(404, "Jeu d'exigences inconnu");
        if (request.headers.get("If-Match") !== set.etag)
          return problem(412, "Le jeu a changé depuis sa lecture");
        const body = (await request.json()) as { definition: Schemas["RequirementSetDefinition"] };
        set.definition = body.definition;
        set.etag = `"${String(set.version)}-${String(Number(set.etag?.split("-")[1]?.replace('"', "") ?? 0) + 1)}"`;
        return HttpResponse.json(set);
      }),
      http.post(`${path}/publications`, ({ params }) => {
        const set = this.findSet(String(params["code"]), Number(params["version"]));
        if (!set) return problem(404, "Jeu d'exigences inconnu");
        if (!this.session.roles.includes("catalogue-reviewer")) return problem(403, "Accès refusé");
        if (set.draftedBy === this.session.user)
          return problem(403, "Le réviseur d'un jeu d'exigences n'en est pas rédacteur.");
        set.status = "PUBLISHED";
        set.publishedBy = this.session.user;
        set.publishedAt = new Date().toISOString();
        return HttpResponse.json(set);
      }),
    ];
  }

  private findSet(code: string, version: number) {
    return this.requirementSets.find((s) => s.code === code && s.version === version);
  }
}
