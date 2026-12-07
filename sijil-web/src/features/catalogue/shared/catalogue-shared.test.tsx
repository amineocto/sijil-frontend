import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { api, call, isApiError } from "@/shared/api";
import { errorLabel } from "@/features/catalogue/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { rubricOf, topLevelKey } from "@/features/catalogue/shared/rubrics";
import { checkMessage } from "@/features/catalogue/shared/pendingChecks";
import { canContributeToCatalogue } from "@/shared/session";
import { server } from "@/test/setup";

describe("code partagé", () => {
  it("convertit une erreur réseau en message lisible", async () => {
    server.use(http.get("/api/domains", () => HttpResponse.error()));
    const error: unknown = await call(api.GET("/api/domains")).catch((e: unknown) => e);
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

  it("rattache les erreurs à leur rubrique et traduit les codes", () => {
    expect(topLevelKey("/retention/duration")).toBe("retention");
    expect(rubricOf("/formats/0").label).toBe("Stockage");
    expect(rubricOf("/inconnu").label).toBe("Identité");
    expect(errorLabel("REQUIRED")).toBe("à renseigner");
    expect(errorLabel("OTHER")).toBe("OTHER");
  });

  it("range une erreur du catalogue dans sa rubrique, avec ou sans le préfixe definition", () => {
    expect(rubricOf("definition/origins/channels").id).toBe("processing");
    expect(rubricOf("definition/processing").id).toBe("processing");
    expect(rubricOf("/retention/policyVersion").id).toBe("retention");
    expect(rubricOf("definition/origins/domains/1").id).toBe("processing");
  });

  it("nomme en français le champ d'un contrôle de soumission", () => {
    expect(checkMessage({ field: "definition/origins/channels", code: "REQUIRED" })).toBe(
      "Canaux de collecte : à renseigner",
    );
    expect(checkMessage({ field: "definition/origins/domains/1", code: "UNKNOWN_DOMAIN" })).toBe(
      "Parcours qui déposent ce type : parcours inconnu ou inactif",
    );
    expect(checkMessage({ field: "definition/retention/legalBasis", code: "PLACEHOLDER" })).toBe(
      "Base légale : valeur provisoire à remplacer",
    );
    expect(checkMessage({ field: "definition/storage/unknown", code: "PATTERN" })).toBe(
      "Emplacement de stockage : format incorrect",
    );
    expect(checkMessage({ field: "referentDomain", code: "UNKNOWN_DOMAIN" })).toBe(
      "Parcours référent : parcours inconnu ou inactif",
    );
  });

  it("réserve la contribution aux contributeurs du parcours", () => {
    const session = { user: "u", roles: ["catalogue-contributor" as const], domains: ["eer"] };
    expect(canContributeToCatalogue(session)).toBe(true);
    expect(canContributeToCatalogue(session, "eer")).toBe(true);
    expect(canContributeToCatalogue(session, "home-loan")).toBe(false);
    expect(canContributeToCatalogue(undefined)).toBe(false);
  });
});
