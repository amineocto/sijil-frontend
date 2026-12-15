import "@/app/app.css";
import "@awb/ui/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { createQueryClient, Providers } from "@/app/Providers";
import { routes } from "@/app/routes";
import { takeReturnPath } from "@/shared/api";
import { keepStoredWorkOf, userOfThisBrowserSession } from "@/shared/storedWork";

async function start() {
  if (import.meta.env.DEV && import.meta.env["VITE_MOCKS"] !== "false") {
    const { worker } = await import("@/mocks/browser");
    await worker.start({ onUnhandledFrame: "bypass" });
  }
  await keepStoredWorkOf(userOfThisBrowserSession);
  const back = takeReturnPath();
  if (back && globalThis.location.pathname === "/") globalThis.history.replaceState(null, "", back);
  const root = document.getElementById("root");
  if (!root) throw new Error("élément #root absent");
  createRoot(root).render(
    <StrictMode>
      <Providers client={createQueryClient()}>
        <RouterProvider router={createBrowserRouter(routes)} />
      </Providers>
    </StrictMode>,
  );
}

void start();
