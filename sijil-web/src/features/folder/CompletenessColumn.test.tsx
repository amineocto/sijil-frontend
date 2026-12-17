import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CompletenessColumn } from "@/features/folder/CompletenessColumn";
import type { CompletenessResult } from "@/shared/completeness/completeness";
import { MemoryRouter } from "react-router";
import { createQueryClient, Providers } from "@/app/Providers";
import { seriousViolations } from "@/test/render";
import { server } from "@/test/setup";

const holder = { kind: "CUSTOMER" as const, id: "CLI-42", role: "HOLDER" as const };
const candidate = (id: string, sijilId: string | null, type = "CIN") => ({
  id,
  type,
  source: sijilId ? "SIJIL" : "FILENET",
  status: "TO_VERIFY" as const,
  createdAt: "2026-11-02T09:00:00Z",
  expiresAt: null,
  sijilId,
});

function result(overrides: Partial<CompletenessResult> = {}): CompletenessResult {
  return {
    requirementSet: "HOME_LOAN_INDIVIDUAL",
    version: 1,
    evaluationDate: "2026-11-22",
    complete: false,
    partial: false,
    hiddenByAccessPolicy: 0,
    requirements: [
      {
        id: "identite",
        label: "Pièce d'identité",
        anyOf: ["CIN"],
        reusable: true,
        parties: [
          {
            party: holder,
            state: "INSUFFICIENT",
            required: 1,
            candidates: [],
            excluded: [
              {
                candidate: candidate("opaque-1", "2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11"),
                reason: "TYPE_TO_VERIFY",
              },
              { candidate: candidate("opaque-2", null), reason: "REJECTED" },
            ],
          },
        ],
      },
      {
        id: "domicile",
        label: "Justificatif de domicile",
        anyOf: ["PROOF_OF_ADDRESS"],
        reusable: true,
        parties: [{ party: holder, state: "SATISFIED", required: 1, candidates: [], excluded: [] }],
      },
      {
        id: "offre",
        label: "Offre de prêt signée",
        anyOf: ["LOAN_OFFER"],
        reusable: false,
        parties: [{ party: holder, state: "MISSING", required: 1, candidates: [], excluded: [] }],
      },
    ],
    toRequest: [],
    ...overrides,
  };
}

function answer(body: CompletenessResult) {
  server.use(http.post("/api/completeness-evaluations", () => HttpResponse.json(body)));
}

function column(onOpen = vi.fn()) {
  render(
    <Providers client={createQueryClient()}>
      <MemoryRouter>
        <CompletenessColumn partyType="CUSTOMER" partyId="CLI-42" refreshedAt={1} onOpen={onOpen} />
      </MemoryRouter>
    </Providers>,
  );
  return screen.findByRole("region", { name: "Complétude du dossier" });
}

describe("Colonne de complétude du dossier", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("compte les exigences réutilisables et explique chaque pièce écartée, sans violation axe", async () => {
    answer(result());
    const region = await column();

    expect(await within(region).findByText("1 sur 2")).toBeVisible();
    expect(within(region).getByText("Dossier incomplet")).toBeVisible();
    const identity = within(region).getByRole("listitem", { name: "Pièce d'identité" });
    expect(within(identity).getByText(/type à vérifier/)).toBeVisible();
    expect(within(identity).getByText(/refusée/)).toBeVisible();
    expect(await seriousViolations(document.body)).toEqual([]);
  });

  it("ouvre une pièce Sijil écartée ; une pièce d'une autre source n'est pas un lien", async () => {
    answer(result());
    const onOpen = vi.fn();
    const region = await column(onOpen);
    const identity = await within(region).findByRole("listitem", { name: "Pièce d'identité" });

    const links = within(identity).getAllByRole("button");
    expect(links).toHaveLength(1);
    await userEvent.click(within(identity).getByRole("button", { name: "CIN" }));
    expect(onOpen).toHaveBeenCalledWith("2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
  });

  it("met à part les exigences à fournir pour chaque nouveau dossier", async () => {
    answer(result());
    const region = await column();

    const perFolder = await within(region).findByRole("list", {
      name: "À fournir pour chaque nouveau dossier",
    });
    expect(within(perFolder).getByText("Offre de prêt signée")).toBeVisible();
    expect(within(perFolder).queryByText(/doit être fournie/)).not.toBeInTheDocument();
  });

  it("dit « Dossier complet » quand toutes les exigences réutilisables sont réunies", async () => {
    const [identity, address, offer] = result().requirements;
    const met = (r: typeof identity) =>
      r && { ...r, parties: r.parties.map((p) => ({ ...p, state: "SATISFIED" as const })) };
    answer(
      result({ requirements: [met(identity), address, offer].filter((r) => r !== undefined) }),
    );
    const region = await column();

    expect(await within(region).findByText("2 sur 2")).toBeVisible();
    expect(within(region).getByText("Dossier complet")).toBeVisible();
  });

  it("ne dit jamais « Dossier complet » quand une source n'a pas répondu", async () => {
    const [identity, address] = result().requirements;
    const met = (r: typeof identity) =>
      r && { ...r, parties: r.parties.map((p) => ({ ...p, state: "SATISFIED" as const })) };
    answer(
      result({
        partial: true,
        requirements: [met(identity), address].filter((r) => r !== undefined),
      }),
    );
    const region = await column();

    expect(await within(region).findByText("2 sur 2")).toBeVisible();
    expect(within(region).queryByText("Dossier complet")).not.toBeInTheDocument();
    expect(within(region).getByText("Complétude non confirmée")).toBeVisible();
  });

  it("n'annonce rien à vérifier quand aucune exigence n'est réutilisable", async () => {
    answer(result({ requirements: result().requirements.filter((r) => !r.reusable) }));
    const region = await column();

    expect(await within(region).findByText("Rien à vérifier depuis la fiche client")).toBeVisible();
  });

  it("compte les types de pièces non consultables", async () => {
    answer(result({ hiddenByAccessPolicy: 2 }));
    const region = await column();

    expect(
      await within(region).findByText("2 types de pièces que vous ne pouvez pas voir"),
    ).toBeVisible();
  });

  it("évalue le titulaire du dossier par son identifiant avec le jeu publié", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post("/api/completeness-evaluations", async ({ request }) => {
        sent.push(await request.clone().json());
        return HttpResponse.json(result());
      }),
    );
    const region = await column();

    await within(region).findByText("1 sur 2");
    expect(sent).toEqual([
      {
        requirementSet: "HOME_LOAN_INDIVIDUAL",
        parties: [{ kind: "CUSTOMER", id: "CLI-42", role: "HOLDER" }],
      },
    ]);
  });

  it("propose de réessayer quand la vérification échoue", async () => {
    let calls = 0;
    server.use(
      http.post("/api/completeness-evaluations", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ status: 503, title: "Indisponible" }, { status: 503 })
          : HttpResponse.json(result());
      }),
    );
    const region = await column();

    await userEvent.click(await within(region).findByRole("button", { name: "Réessayer" }));
    expect(await within(region).findByText("1 sur 2")).toBeVisible();
  });
});
