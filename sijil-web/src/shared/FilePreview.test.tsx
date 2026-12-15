import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilePreview } from "@/shared/FilePreview";
import { seriousViolations } from "@/test/render";

const revoke = vi.fn();

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = revoke;
  revoke.mockClear();
});

function file(name: string, type: string) {
  return new File(["contenu"], name, { type });
}

describe("Aperçu d'un fichier local", () => {
  it("affiche une image locale avec un texte alternatif qui nomme le fichier", () => {
    render(<FilePreview file={file("cin.png", "image/png")} />);
    expect(screen.getByRole("img", { name: "Aperçu de cin.png" })).toHaveAttribute(
      "src",
      "blob:local",
    );
  });

  it("affiche un PDF local dans un cadre titré, et libère l'adresse en partant", () => {
    const { unmount } = render(<FilePreview file={file("cin.pdf", "application/pdf")} />);
    expect(screen.getByTitle("Aperçu de cin.pdf")).toHaveAttribute("src", "blob:local");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:local");
  });

  it("zoome et pivote l'affichage", async () => {
    const user = userEvent.setup();
    render(<FilePreview file={file("cin.png", "image/png")} />);
    await user.click(screen.getByRole("button", { name: "Zoom avant" }));
    expect(screen.getByText("125 %")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Pivoter" }));
    expect(screen.getByTestId("apercu-local").style.transform).toContain("rotate(90deg)");
  });

  it("dit qu'un format ne s'affiche pas", () => {
    render(<FilePreview file={file("scan.tif", "image/tiff")} />);
    expect(screen.getByText("Ce format ne s'affiche pas ici.")).toBeVisible();
  });

  it("agrandit l'aperçu et le referme par Échap", async () => {
    const user = userEvent.setup();
    render(<FilePreview file={file("cin.pdf", "application/pdf")} />);
    const enlarge = screen.getByRole("button", { name: "Agrandir" });
    await user.click(enlarge);
    expect(screen.getByRole("dialog", { name: "Aperçu de cin.pdf" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(enlarge).toHaveFocus();
  });

  it("n'a aucune violation d'accessibilité sérieuse", async () => {
    const { container } = render(<FilePreview file={file("cin.png", "image/png")} />);
    expect(await seriousViolations(container)).toEqual([]);
  });
});
