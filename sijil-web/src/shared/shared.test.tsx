import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { http, HttpResponse } from "msw";
import { ApiError } from "@/shared/http/ApiError";
import { accessHeaders } from "@/shared/access";
import { api, call, callWithETag, isApiError } from "@/shared/api";
import { formatSize, statusLabel } from "@/shared/labels";
import {
  displayValue,
  fieldsOf,
  formatValue,
  humanize,
  toMetadata,
  toValues,
} from "@/shared/metadata";
import { QueryState } from "@/shared/QueryState";
import { canChangeVipMarker, canContribute } from "@/shared/session";
import { Button, ButtonLink, Tag } from "@/shared/ui";
import { FAMILY_ICONS, TYPE_ICONS, typeIcon } from "@/shared/ui/icons";
import { CIN } from "@/mocks/data";
import { server } from "@/test/setup";

describe("code partagé", () => {
  it("convertit une erreur réseau en message lisible", async () => {
    server.use(http.get("/api/session", () => HttpResponse.error()));
    const error: unknown = await call(api.GET("/api/session")).catch((e: unknown) => e);
    expect(isApiError(error) && error.status).toBe(0);
  });

  it("garde la référence de corrélation d'une réponse en erreur sans corps", async () => {
    server.use(
      http.get(
        "/api/domains",
        () => new HttpResponse(null, { status: 502, headers: { "X-Correlation-Id": "c-1" } }),
      ),
    );
    const error: unknown = await call(api.GET("/api/domains")).catch((e: unknown) => e);
    expect(isApiError(error) && error.correlationId).toBe("c-1");
  });

  it("rend l'ETag avec les données", async () => {
    server.use(
      http.get("/api/session", () =>
        HttpResponse.json({ user: "u", roles: [] }, { headers: { ETag: '"v3"' } }),
      ),
    );
    const { etag } = await callWithETag(api.GET("/api/session"));
    expect(etag).toBe('"v3"');
  });

  it("affiche une erreur inattendue sans référence", () => {
    render(
      <QueryState
        query={{ data: undefined, error: new Error("x"), isPending: false, refetch: () => null }}
      >
        {() => null}
      </QueryState>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Une erreur inattendue est survenue.");
  });

  it("dit qu'un refus est un refus, sans proposer de réessayer", () => {
    const refused = new ApiError(403, { title: "Accès refusé", detail: "Rôle requis." }, "c-1");
    render(
      <QueryState
        query={{ data: undefined, error: refused, isPending: false, refetch: () => null }}
      >
        {() => null}
      </QueryState>,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Accès refusé");
    expect(alert).toHaveTextContent("Rôle requis.");
    expect(alert).toHaveTextContent("c-1");
    expect(alert).not.toHaveTextContent("Une erreur est survenue");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("écrit l'étiquette à contour en orange-700, lisible sur fond blanc (4,5:1)", () => {
    render(<Tag variant="outline">Carte</Tag>);
    const tag = screen.getByText("Carte");
    expect(tag).toHaveClass("text-orange-700", "border-orange-700");
    expect(tag).not.toHaveClass("text-orange-600");
  });

  it("garde le lien-bouton secondaire lisible au repos et au survol (4,5:1 sur orange-50 et orange-100)", () => {
    render(
      <MemoryRouter>
        <ButtonLink variant="secondary" to="/catalogue">
          Catalogue
        </ButtonLink>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Catalogue" })).toHaveClass(
      "bg-orange-50",
      "text-orange-700",
      "hover:bg-orange-100",
      "hover:text-orange-800",
    );
  });

  it("fonce le texte du bouton secondaire au survol et à l'appui (4,5:1 sur orange-200 et orange-300)", () => {
    render(<Button variant="secondary">Enregistrer</Button>);
    expect(screen.getByRole("button", { name: "Enregistrer" })).toHaveClass(
      "hover:text-orange-800",
      "active:text-orange-900",
    );
  });

  it("donne à chaque type son icône, à défaut celle de sa famille", () => {
    expect(typeIcon("CIN", "IDENTITY")).toBe(TYPE_ICONS["CIN"]);
    expect(typeIcon("PASSPORT", "IDENTITY")).not.toBe(typeIcon("CIN", "IDENTITY"));
    expect(typeIcon("NOUVEAU_TYPE", "INCOME")).toBe(FAMILY_ICONS["INCOME"]);
    expect(typeIcon("NOUVEAU_TYPE", undefined)).toBeDefined();
  });

  it("relaie finalité et motif en en-têtes, sans valeur vide", () => {
    expect(accessHeaders({})).toEqual({});
    expect(accessHeaders({ purpose: " Contrôle ", breakGlassReason: "  " })).toEqual({
      "X-Access-Purpose": "Contr%C3%B4le",
    });
    expect(accessHeaders({ breakGlassReason: "Litige" })).toEqual({
      "X-Break-Glass-Reason": "Litige",
    });
  });

  it("encode finalité et motif en UTF-8, pour tout texte saisi", () => {
    const headers = accessHeaders({ purpose: "مراجعة – 12 €", breakGlassReason: "Litige’s" });
    expect(() => new Headers(headers)).not.toThrow();
    expect(decodeURIComponent(headers["X-Access-Purpose"] ?? "")).toBe("مراجعة – 12 €");
    expect(decodeURIComponent(headers["X-Break-Glass-Reason"] ?? "")).toBe("Litige’s");
  });

  it("génère les champs depuis le schéma et type les valeurs", () => {
    const fields = fieldsOf(CIN.definition.metadataSchema);
    expect(fields.map((f) => [f.name, f.kind, f.required])).toEqual([
      ["documentNumber", "text", true],
      ["expirationDate", "date", false],
      ["nationality", "choice", false],
      ["pages", "number", false],
      ["recto", "boolean", false],
    ]);
    expect(
      toMetadata(fields, {
        documentNumber: " AB1 ",
        pages: "2",
        recto: "true",
        expirationDate: "",
      }),
    ).toEqual({ documentNumber: "AB1", pages: 2, recto: true });
    expect(fieldsOf(undefined)).toEqual([]);
    expect(toValues({ a: 1, b: null, c: { x: 1 } })).toEqual({ a: "1", b: "", c: '{"x":1}' });
    expect(formatValue(undefined)).toBe("");
  });

  it("rend lisibles les noms de champ sans libellé et les dates ISO", () => {
    expect(humanize("expirationDate")).toBe("Expiration date");
    expect(humanize("title_number")).toBe("Title number");
    expect(displayValue("2030-06-30")).toBe("30/06/2030");
    expect(displayValue("AB123456")).toBe("AB123456");
    expect(displayValue(1200.5)).toBe("1200.5");
  });

  it("formate tailles et états", () => {
    expect(formatSize(12)).toBe("12 o");
    expect(formatSize(2048)).toBe("2 Ko");
    expect(formatSize(3 * 1024 * 1024)).toBe("3.0 Mo");
    expect(statusLabel("ACTIVE")).toBe("Actif");
    expect(statusLabel("INCONNU")).toBe("INCONNU");
  });

  it("réserve les modifications aux contributeurs du parcours propriétaire", () => {
    const session = {
      user: "u",
      domains: ["eer"],
      roles: ["sijil-contributor" as const],
      vipDomainMember: false,
    };
    expect(canContribute(session)).toBe(true);
    expect(canContribute(session, "eer")).toBe(true);
    expect(canContribute(session, "home-loan")).toBe(false);
    const reader = { user: "l", domains: [], roles: ["sijil-reader" as const] };
    expect(canContribute({ ...reader, vipDomainMember: false })).toBe(false);
    expect(canContribute(undefined)).toBe(false);
  });

  it("réserve le marqueur VIP aux contributeurs membres du parcours VIP (ADR 0060)", () => {
    const contributor = { user: "u", domains: ["eer"], roles: ["sijil-contributor" as const] };
    expect(canChangeVipMarker({ ...contributor, vipDomainMember: true })).toBe(true);
    expect(canChangeVipMarker({ ...contributor, vipDomainMember: false })).toBe(false);
    const reader = { user: "l", domains: [], roles: ["sijil-reader" as const] };
    expect(canChangeVipMarker({ ...reader, vipDomainMember: true })).toBe(false);
    expect(canChangeVipMarker(undefined)).toBe(false);
  });
});
