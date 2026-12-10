import { render } from "@testing-library/react";
import axe from "axe-core";
import { createMemoryRouter, RouterProvider } from "react-router";
import { createQueryClient, Providers } from "@/app/Providers";
import { routes } from "@/app/routes";

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <Providers client={createQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { ...view, router };
}

export async function seriousViolations(container: HTMLElement): Promise<string[]> {
  const contrastIsNotMeasurableInJsdom = { "color-contrast": { enabled: false } };
  const previewIframesAreNotApplicationPages = false;
  const results = await axe.run(container, {
    rules: contrastIsNotMeasurableInJsdom,
    iframes: previewIframesAreNotApplicationPages,
  });
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}
