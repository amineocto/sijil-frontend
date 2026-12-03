import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Thumbnail } from "./Thumbnail";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Thumbnail", () => {
  it("releases the connection of a refused thumbnail by discarding its body", async () => {
    const refused = new Response("refus", { status: 403 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(refused));

    const { container } = render(<Thumbnail id="d-1" label="CIN" />);

    await waitFor(() => {
      expect(refused.bodyUsed).toBe(true);
    });
    expect(container.querySelector("img")).toBeNull();
  });

  it("cancels the request when the page is left before the answer", () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>(() => undefined);
      }),
    );

    const { unmount } = render(<Thumbnail id="d-2" label="CIN" />);
    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it("creates no image for an answer that arrives after the page was left", async () => {
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    const created = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:vignette");

    const { unmount } = render(<Thumbnail id="d-3" label="CIN" />);
    unmount();
    const late = new Response(new Blob(["png"]), { status: 200 });
    answer(late);

    await waitFor(() => {
      expect(late.bodyUsed).toBe(true);
    });
    expect(created).not.toHaveBeenCalled();
  });

  it("shows the thumbnail it receives", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(new Blob(["png"]), { status: 200 })),
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:vignette");

    const { findByAltText } = render(<Thumbnail id="d-4" label="CIN" />);

    expect((await findByAltText("Vignette CIN")).getAttribute("src")).toBe("blob:vignette");
  });
});
