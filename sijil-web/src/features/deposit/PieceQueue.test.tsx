import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { HolderBanner } from "@/features/deposit/HolderBanner";
import { PieceQueue } from "@/features/deposit/PieceQueue";
import { addFiles, newPiece, type Holder, type Piece } from "@/features/deposit/batch";
import { seriousViolations } from "@/test/render";

const pdf = (name: string) => new File(["%PDF-1.7"], name, { type: "application/pdf" });

function Queue({ initial = [] as Piece[], onResend = vi.fn(), removable = true }) {
  const [pieces, setPieces] = useState(initial);
  const [duplicates, setDuplicates] = useState<string[]>([]);
  const [selected, setSelected] = useState(initial[0]?.id);
  return (
    <PieceQueue
      pieces={pieces}
      selected={selected}
      duplicates={duplicates}
      onAdd={(files) => {
        const added = addFiles(pieces, files);
        setPieces(added.pieces);
        setDuplicates(added.duplicates);
      }}
      onSelect={setSelected}
      onResend={onResend}
      {...(removable && {
        onRemove: (id: string) => {
          setPieces((current) => current.filter((p) => p.id !== id));
        },
      })}
    />
  );
}

function dropZone() {
  return screen
    .getByText(/Glissez vos fichiers ici/)
    .closest('[role="presentation"]') as HTMLElement;
}

describe("File des pièces", () => {
  it("ajoute plusieurs fichiers d'un coup", async () => {
    const user = userEvent.setup();
    render(<Queue />);
    await user.upload(screen.getByLabelText(/Glissez vos fichiers ici/), [
      pdf("cin.pdf"),
      pdf("rib.pdf"),
    ]);
    const list = screen.getByRole("list", { name: "Pièces à déposer" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("ajoute par glisser-déposer", () => {
    render(<Queue />);
    fireEvent.drop(dropZone(), { dataTransfer: { files: [pdf("cin.pdf"), pdf("rib.pdf")] } });
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("retire une pièce ajoutée par erreur", async () => {
    const user = userEvent.setup();
    render(<Queue initial={[newPiece(pdf("cin.pdf")), newPiece(pdf("rib.pdf"))]} />);
    await user.click(screen.getByRole("button", { name: "Retirer cin.pdf" }));
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("rib.pdf");
  });

  it("ne retire ni une pièce en cours d'envoi, ni une pièce déposée", () => {
    const sending = { ...newPiece(pdf("cin.pdf")), status: "sending" as const };
    const deposited = { ...newPiece(pdf("rib.pdf")), status: "deposited" as const };
    render(<Queue initial={[sending, deposited]} />);
    expect(screen.queryByRole("button", { name: /^Retirer/ })).not.toBeInTheDocument();
  });

  it("ne propose pas de retirer pendant un dépôt en cours", () => {
    render(<Queue initial={[newPiece(pdf("cin.pdf"))]} removable={false} />);
    expect(screen.queryByRole("button", { name: "Retirer cin.pdf" })).not.toBeInTheDocument();
  });

  it("signale un fichier déjà dans la file", async () => {
    const user = userEvent.setup();
    const cin = pdf("cin.pdf");
    render(<Queue initial={[newPiece(cin)]} />);
    await user.upload(screen.getByLabelText(/Glissez vos fichiers ici/), cin);
    expect(screen.getByText("cin.pdf est déjà dans la file.")).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("marque la pièce sélectionnée et en change au clic", async () => {
    const user = userEvent.setup();
    render(<Queue initial={[newPiece(pdf("cin.pdf")), newPiece(pdf("rib.pdf"))]} />);
    expect(screen.getByRole("button", { name: /^cin\.pdf/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await user.click(screen.getByRole("button", { name: /^rib\.pdf/ }));
    expect(screen.getByRole("button", { name: /^rib\.pdf/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByRole("button", { name: /^cin\.pdf/ })).not.toHaveAttribute("aria-current");
  });

  it("dit l'état de chaque pièce", () => {
    const pieces: Piece[] = [
      newPiece(pdf("a.pdf")),
      { ...newPiece(pdf("b.pdf")), status: "deposited" },
    ];
    render(<Queue initial={pieces} />);
    expect(screen.getByRole("button", { name: /a\.pdf.*À compléter/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /b\.pdf.*Déposée/ })).toBeVisible();
  });

  it("explique un refus et propose de renvoyer le fichier", async () => {
    const user = userEvent.setup();
    const onResend = vi.fn();
    const refused: Piece = {
      ...newPiece(pdf("scan.pdf")),
      status: "refused",
      refusal: "Envoi refusé par le stockage (403)",
    };
    render(<Queue initial={[refused]} onResend={onResend} />);
    expect(screen.getByText("Envoi refusé par le stockage (403)")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Renvoyer ce fichier" }));
    expect(onResend).toHaveBeenCalledWith(refused.id);
  });

  it("n'a aucune violation d'accessibilité sérieuse", async () => {
    const { container } = render(
      <Queue
        initial={[
          newPiece(pdf("cin.pdf")),
          { ...newPiece(pdf("b.pdf")), status: "refused", refusal: "Refus" },
        ]}
      />,
    );
    expect(await seriousViolations(container)).toEqual([]);
  });
});

function Banner({ fromFolder }: { fromFolder: boolean }) {
  const [holder, setHolder] = useState<Holder>({ partyType: "CUSTOMER", partyId: "CLI-42" });
  return (
    <HolderBanner
      holder={holder}
      fromFolder={fromFolder}
      parcours="Crédit immobilier"
      count={3}
      onChange={(patch) => {
        setHolder((h) => ({ ...h, ...patch }));
      }}
    />
  );
}

describe("Bandeau du titulaire", () => {
  it("reprend le titulaire du dossier, et laisse en choisir un autre", async () => {
    const user = userEvent.setup();
    render(<Banner fromFolder />);
    expect(
      screen.getByRole("heading", { name: "Client CLI-42 · Parcours Crédit immobilier" }),
    ).toBeVisible();
    expect(screen.getByText("3 pièces chargées")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: /Identifiant du titulaire/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Déposer pour un autre titulaire" }));
    expect(screen.getByRole("textbox", { name: /Identifiant du titulaire/ })).toHaveValue("CLI-42");
  });

  it("demande le titulaire quand on ne vient pas d'un dossier, et signale son absence", () => {
    render(
      <HolderBanner
        holder={{ partyType: "CUSTOMER", partyId: "" }}
        fromFolder={false}
        parcours="Crédit immobilier"
        count={0}
        error="Obligatoire"
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("textbox", { name: /Identifiant du titulaire/ }),
    ).toHaveAccessibleDescription(/Obligatoire/);
  });
});
