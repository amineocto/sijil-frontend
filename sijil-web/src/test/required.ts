import { screen } from "@testing-library/react";

export function expectStarred(label: string) {
  const found = screen.getAllByText(label, { selector: "label, legend", exact: false });
  expect(found.some((element) => element.textContent === `${label}*`)).toBe(true);
}
