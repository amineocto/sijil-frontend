import { fireEvent, render, screen } from "@testing-library/react";
import { DataTable } from "@/shared/ui/page";

const rows = [{ id: "a", label: "Carte d'identité", note: "CIN" }];

function Table({ onRow, onButton }: { onRow: (id: string) => void; onButton: () => void }) {
  return (
    <DataTable
      label="Pièces"
      rows={rows}
      rowKey={(r) => r.id}
      rowAction={(r) => () => {
        onRow(r.id);
      }}
      columns={[
        { header: "Pièce", cell: (r) => r.label },
        { header: "Code", cell: (r) => <span>{r.note}</span> },
        {
          header: "Action",
          cell: () => (
            <button type="button" onClick={onButton}>
              Restaurer
            </button>
          ),
        },
      ]}
      mobile={(r) => r.label}
    />
  );
}

describe("Tableau de données", () => {
  it("ouvre la ligne d'un clic n'importe où sur elle", () => {
    const onRow = vi.fn();
    render(<Table onRow={onRow} onButton={vi.fn()} />);
    fireEvent.click(screen.getByText("CIN"));
    fireEvent.click(screen.getByText("Carte d'identité"));
    expect(onRow).toHaveBeenCalledTimes(2);
    expect(onRow).toHaveBeenCalledWith("a");
  });

  it("laisse les boutons de la ligne faire leur propre action", () => {
    const onRow = vi.fn();
    const onButton = vi.fn();
    render(<Table onRow={onRow} onButton={onButton} />);
    fireEvent.click(screen.getByRole("button", { name: "Restaurer" }));
    expect(onButton).toHaveBeenCalledOnce();
    expect(onRow).not.toHaveBeenCalled();
  });

  it("montre qu'une ligne s'ouvre au survol", () => {
    render(<Table onRow={vi.fn()} onButton={vi.fn()} />);
    expect(screen.getByText("CIN").closest("tr")).toHaveClass("cursor-pointer");
  });
});
