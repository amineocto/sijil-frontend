import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { REVIEWER } from "@/mocks/catalogue-data";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";
import { reviewProblems, today, toReview } from "@/features/catalogue/review/form";
import { expectStarred } from "@/test/required";

const REVIEW = "/catalogue/types/SALARY_CERTIFICATE/versions/2/revue";

function asReviewer() {
  stub.session = REVIEWER;
}

async function approveAndConfirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "Approuver et publier" }));
  await user.click(screen.getByRole("button", { name: "Approuver et publier" }));
  await user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", { name: "Publier la version" }),
  );
}

describe("File de revue", () => {
  it("charge la page suivante de la file au clic sur « Charger plus »", async () => {
    asReviewer();
    const user = userEvent.setup();
    const inReview = (code: string) => ({
      code,
      label: null,
      family: null,
      ownerDomain: "eer",
      referentDomain: "eer",
      latest: {
        version: 1,
        status: "IN_REVIEW" as const,
        effectiveFrom: null,
        submittedBy: "u1",
        reviewedBy: null,
      },
    });
    const statuses: (string | null)[] = [];
    server.use(
      http.get("/api/document-types", ({ request }) => {
        const query = new URL(request.url).searchParams;
        statuses.push(query.get("status"));
        return query.get("cursor") === "p2"
          ? HttpResponse.json({
              items: [inReview("SECOND_PAGE")],
              page: { size: 1, hasMore: false, nextCursor: null },
            })
          : HttpResponse.json({
              items: [inReview("FIRST_PAGE")],
              page: { size: 1, hasMore: true, nextCursor: "p2" },
            });
      }),
    );
    renderAt("/catalogue/revues");
    expect(await screen.findByRole("link", { name: /FIRST_PAGE/ })).toBeVisible();
    expect(screen.queryByText(/affinez la liste/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Charger plus" }));

    expect(await screen.findByRole("link", { name: /SECOND_PAGE/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /FIRST_PAGE/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
    expect(statuses).toEqual(["IN_REVIEW", "IN_REVIEW"]);
  });

  it("liste les versions en revue, sans violation axe", async () => {
    asReviewer();
    const { container } = renderAt("/catalogue/revues");

    const link = await screen.findByRole("link", { name: "Attestation de salaire" });
    expect(link).toHaveAttribute("href", REVIEW);
    expect(screen.getByRole("link", { name: "File de revue" })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("dit quand rien n'attend de revue", async () => {
    asReviewer();
    stub.types = stub.types.filter((t) => t.code !== "SALARY_CERTIFICATE");
    renderAt("/catalogue/revues");
    expect(await screen.findByText("Aucune version en attente de revue")).toBeVisible();
    expect(screen.getByText(/Une version soumise par un contributeur apparaît ici/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir le catalogue des types" })).toHaveAttribute(
      "href",
      "/catalogue",
    );
  });

  it("signale une panne et propose de réessayer", async () => {
    server.use(
      http.get("/api/document-types", () =>
        HttpResponse.json({ type: "x", title: "Erreur", status: 502 }, { status: 502 }),
      ),
    );
    renderAt("/catalogue/revues");
    expect(await screen.findByRole("button", { name: /Réessayer/ })).toBeVisible();
  });

  it("n'affiche le lien de la file qu'aux réviseurs", async () => {
    renderAt("/catalogue");
    await screen.findByRole("table");
    expect(screen.queryByRole("link", { name: "File de revue" })).not.toBeInTheDocument();
  });
});

describe("Revue d'une version", () => {
  it("montre les différences avec la version publiée puis approuve avec une date d'effet", async () => {
    asReviewer();
    const user = userEvent.setup();
    const { container } = renderAt(REVIEW);

    const table = await screen.findByRole("table", { name: "Champs modifiés" });
    expect(
      screen.getByRole("heading", { name: "Revue du type « Attestation de salaire », version 2" }),
    ).toBeVisible();
    expect(await screen.findByText("Crédit immobilier")).toBeVisible();
    expect(screen.queryByText(/SALARY_CERTIFICATE|home-loan/)).not.toBeInTheDocument();
    const changed = within(table).getByText("Taille maximale (Mo)").closest("tr") as HTMLElement;
    expect(changed).toHaveTextContent("10");
    expect(changed).toHaveTextContent("5");
    expect(screen.getByText(/Différences avec la version publiée v1/)).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);

    expect(screen.getByRole("radio", { name: "Approuver et publier" })).not.toBeChecked();
    expectStarred("Décision");
    await user.click(screen.getByRole("button", { name: "Enregistrer la décision" }));
    expect(screen.getByText("Choisissez une décision")).toBeVisible();

    await user.click(screen.getByRole("radio", { name: "Approuver et publier" }));
    await user.click(screen.getByRole("button", { name: "Approuver et publier" }));
    const confirmation = screen.getByRole("alertdialog", {
      name: "Publier la version 2 du type « Attestation de salaire » ?",
    });
    expect(confirmation).toHaveTextContent("Une version publiée ne se modifie plus");

    await user.click(within(confirmation).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(stub.types.find((t) => t.code === "SALARY_CERTIFICATE")?.versions[0]?.status).toBe(
      "IN_REVIEW",
    );

    await user.click(screen.getByRole("button", { name: "Approuver et publier" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Publier la version" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent("état « Publié »");
    const version = stub.types.find((t) => t.code === "SALARY_CERTIFICATE")?.versions[0];
    expect(version?.status).toBe("PUBLISHED");
    expect(version?.effectiveFrom).toBe(today());
  });

  it("exige un motif pour demander des modifications", async () => {
    asReviewer();
    const user = userEvent.setup();
    renderAt(REVIEW);

    await user.click(await screen.findByRole("radio", { name: "Demander des modifications" }));
    await user.click(screen.getByRole("button", { name: "Demander des modifications" }));
    expect(await screen.findByText("Motif obligatoire")).toBeVisible();

    await user.type(screen.getByRole("textbox", { name: /Motif/ }), "Préciser la finalité.");
    await user.click(screen.getByRole("button", { name: "Demander des modifications" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    expect(await screen.findByRole("status")).toHaveTextContent("état « Brouillon »");
    expect(stub.types.find((t) => t.code === "SALARY_CERTIFICATE")?.versions[0]?.reviewReason).toBe(
      "Préciser la finalité.",
    );
  });

  it("rend le refus des quatre yeux : on ne revoit pas sa propre soumission", async () => {
    stub.session = { ...REVIEWER, user: "contributeur.credit" };
    const user = userEvent.setup();
    renderAt(REVIEW);

    await approveAndConfirm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vous ne pouvez pas revoir une version que vous avez soumise",
    );
  });

  it("prévient quand la version a changé depuis la lecture", async () => {
    asReviewer();
    const user = userEvent.setup();
    renderAt(REVIEW);
    await screen.findByRole("button", { name: "Enregistrer la décision" });
    const version = stub.types.find((t) => t.code === "SALARY_CERTIFICATE")?.versions[0];
    if (version) version.revision += 1;

    await approveAndConfirm(user);

    expect(await screen.findByText("La version a changé depuis votre lecture")).toBeVisible();
  });

  it("n'a rien à revoir pour une version publiée, et montre une première version entière", async () => {
    renderAt("/catalogue/types/LOAN_OFFER/versions/1/revue");
    expect(await screen.findByText("Rien à revoir")).toBeVisible();
    expect(screen.getByText("Définition proposée (première version)")).toBeVisible();
  });

  it("signale une version inconnue", async () => {
    renderAt("/catalogue/types/SALARY_CERTIFICATE/versions/9/revue");
    expect(await screen.findByRole("alert")).toHaveTextContent("Type inconnu");
  });

  it("valide la décision avant l'envoi", () => {
    const base = { reason: "", comment: "" };
    expect(reviewProblems({ ...base, decision: "APPROVE", effectiveFrom: "2000-01-01" })).toEqual({
      effectiveFrom: "La date d'effet ne peut pas être passée",
    });
    expect(reviewProblems({ ...base, decision: "APPROVE", effectiveFrom: "" })).toEqual({
      effectiveFrom: "Date d'effet obligatoire",
    });
    expect(
      toReview({
        decision: "REQUEST_CHANGES",
        effectiveFrom: "",
        reason: " Motif ",
        comment: " Note ",
      }),
    ).toEqual({ decision: "REQUEST_CHANGES", reason: "Motif", comment: "Note" });
    expect(today(new Date("2026-11-20T23:30:00Z"))).toBe("2026-11-20");
  });
});
