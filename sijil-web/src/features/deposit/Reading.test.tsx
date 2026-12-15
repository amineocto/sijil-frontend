import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CIN } from "@/mocks/data";
import { renderAt } from "@/test/render";
import { server } from "@/test/setup";
import {
  addPieces,
  chooseCin,
  findPieceRow,
  FROM_FOLDER,
  pdf,
  stubPreview,
  typeNumber,
} from "@/test/deposit";

const BANNER = "Lu automatiquement sur le fichier : vérifiez avant de déposer";
const READABLE_CIN = {
  ...CIN,
  definition: {
    ...CIN.definition,
    processing: {
      ocr: true,
      extraction: "MRZ",
      prefill: { documentNumber: "documentNumber", expirationDate: "expiryDate" },
    },
  },
};
const READ = {
  status: "READ",
  metadata: { documentNumber: "AB123456", expirationDate: "2031-05-01" },
};

interface Counts {
  sessions: number;
  readings: number;
  polls: number;
}

function readable(result: () => object): Counts {
  const counts = { sessions: 0, readings: 0, polls: 0 };
  server.use(
    http.get("/api/document-types/CIN", () => HttpResponse.json(READABLE_CIN)),
    http.post("/api/upload-sessions", () => {
      counts.sessions++;
      return undefined;
    }),
    http.post("/api/upload-sessions/:id/readings", () => {
      counts.readings++;
      return HttpResponse.json({ status: "REQUESTED" }, { status: 202 });
    }),
    http.get("/api/upload-sessions/:id/reading", () => {
      counts.polls++;
      return HttpResponse.json(result());
    }),
  );
  return counts;
}

beforeEach(stubPreview);

describe("Dépôt en lot : lecture de la pièce avant le dépôt", () => {
  it("pré-remplit les rubriques lues et l'annonce", async () => {
    readable(() => READ);
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);

    expect(await screen.findByText(BANNER, {}, { timeout: 3000 })).toBeVisible();
    const number = screen.getByRole("textbox", { name: /Numéro/ });
    expect(number).toHaveValue("AB123456");
    expect(number).toHaveAccessibleDescription(/Lu automatiquement/);
    expect(screen.getByRole("textbox", { name: /Date d'expiration/ })).toHaveValue("01/05/2031");
  });

  it("ne remplace pas une valeur saisie avant la fin de la lecture", async () => {
    let done = false;
    const counts = readable(() => (done ? READ : { status: "REQUESTED" }));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);
    await waitFor(() => {
      expect(counts.readings).toBe(1);
    });
    await typeNumber(user, "EE1");
    done = true;

    expect(await screen.findByText(BANNER, {}, { timeout: 3000 })).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Numéro/ })).toHaveValue("EE1");
    expect(screen.getByRole("textbox", { name: /Date d'expiration/ })).toHaveValue("01/05/2031");
  });

  it("ignore un résultat arrivé après un changement de type", async () => {
    const counts = readable(() => READ);
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);
    await waitFor(() => {
      expect(counts.readings).toBe(1);
    });
    await user.selectOptions(screen.getByRole("combobox", { name: /Type de document/ }), "");
    await waitFor(
      () => {
        expect(counts.polls).toBeGreaterThan(0);
      },
      { timeout: 3000 },
    );

    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    await chooseCin(user);
    expect(await screen.findByRole("textbox", { name: /Numéro/ })).toHaveValue("");
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
  });

  it("dépose avec le fichier déjà envoyé pour la lecture", async () => {
    const counts = readable(() => READ);
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);
    await screen.findByText(BANNER, {}, { timeout: 3000 });
    await user.click(screen.getByRole("button", { name: "Déposer la pièce prête" }));

    expect(await findPieceRow("cin.pdf", "Déposée")).toBeVisible();
    expect(counts.sessions).toBe(1);
  });

  it("refuse une pièce où l'antivirus trouve un virus", async () => {
    readable(() => ({ status: "INFECTED" }));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);

    expect(await findPieceRow("cin.pdf", "Refusée")).toBeVisible();
    expect(screen.getByText("Fichier refusé : virus détecté.")).toBeVisible();
  });

  it("dit quand rien n'a pu être lu", async () => {
    readable(() => ({ status: "NOTHING_FOUND" }));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);

    expect(
      await screen.findByText(
        "Rien n'a pu être lu sur ce fichier : complétez à la main.",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();
  });

  it("cesse d'attendre une lecture qui ne vient pas, et laisse déposer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      readable(() => ({ status: "REQUESTED" }));
      renderAt(FROM_FOLDER);
      const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
      await addPieces(user, pdf("cin.pdf"));
      await chooseCin(user);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(31_000);
      });

      expect(await screen.findByText("Lecture indisponible : complétez à la main.")).toBeVisible();
      await typeNumber(user, "EE123456");
      expect(await findPieceRow("cin.pdf", "Prête")).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("ne lit rien pour un type sans extraction", async () => {
    const counts = { readings: 0, sessions: 0 };
    server.use(
      http.post("/api/upload-sessions", () => {
        counts.sessions++;
        return undefined;
      }),
      http.post("/api/upload-sessions/:id/readings", () => {
        counts.readings++;
        return HttpResponse.json({ status: "REQUESTED" }, { status: 202 });
      }),
    );
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("cin.pdf"));
    await chooseCin(user);
    await typeNumber(user, "EE123456");

    expect(counts).toEqual({ readings: 0, sessions: 0 });
  });
});
