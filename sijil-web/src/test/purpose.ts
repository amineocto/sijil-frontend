import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";

export async function purposeField(): Promise<HTMLElement> {
  const field = await screen.findByRole("combobox", { name: /Finalité/ });
  await waitFor(() => {
    expect(within(field).getAllByRole("option").length).toBeGreaterThan(1);
  });
  return field;
}

export async function choosePurpose(user: UserEvent, code: string): Promise<void> {
  await user.selectOptions(await purposeField(), code);
}
