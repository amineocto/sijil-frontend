import { screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

export type User = ReturnType<typeof userEvent.setup>;

export const FROM_FOLDER = "/depot?partyType=CUSTOMER&partie=CLI-42";

export function pdf(name: string): File {
  return new File([`%PDF-1.7 ${name}`], name, { type: "application/pdf" });
}

export function stubPreview() {
  URL.createObjectURL = vi.fn(() => "blob:apercu");
  URL.revokeObjectURL = vi.fn();
}

export async function addPieces(user: User, ...files: File[]) {
  await user.upload(await screen.findByLabelText(/Glissez vos fichiers ici/), files);
}

export async function chooseCin(user: User) {
  const select = await screen.findByRole("combobox", { name: /Type de document/ });
  await user.selectOptions(
    select,
    await screen.findByRole("option", { name: "Carte d'identité nationale" }),
  );
}

export async function typeNumber(user: User, value: string) {
  await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), value);
}

export async function fillCin(user: User, value: string) {
  await chooseCin(user);
  await typeNumber(user, value);
}

export function pieceRow(name: string, state?: string) {
  return screen.getByRole("button", {
    name: new RegExp(`^${name.replace(".", "\\.")}${state ? `.*${state}` : ""}`),
  });
}

export function findPieceRow(name: string, state: string) {
  return screen.findByRole(
    "button",
    { name: new RegExp(`^${name.replace(".", "\\.")}.*${state}`) },
    { timeout: 5000 },
  );
}

export function refusal(errors: { field: string; code: string }[]) {
  return HttpResponse.json(
    { title: "Règle métier non respectée", status: 422, detail: "Dépôt non conforme.", errors },
    { status: 422, headers: { "Content-Type": "application/problem+json" } },
  );
}

export function receptionIs(status: string) {
  return http.get("/api/documents/:id/reception", ({ params }) =>
    HttpResponse.json({
      id: params["id"],
      status,
      lastVersion: 1,
      pendingVersion: false,
      revision: 2,
    }),
  );
}
