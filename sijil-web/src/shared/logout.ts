import { CSRF_HEADER, readCsrfToken } from "@/shared/http/csrf";
import { navigation } from "@/shared/api";
import { forgetRecentFolders } from "@/shared/recentFolders";
import { forgetStoredWork } from "@/shared/storedWork";

export async function logout() {
  forgetRecentFolders();
  forgetStoredWork();
  const response = await globalThis.fetch(`${globalThis.location.origin}/logout`, {
    method: "POST",
    credentials: "same-origin",
    headers: { [CSRF_HEADER]: readCsrfToken() ?? "" },
  });
  const body = response.ok ? ((await response.json()) as { redirectUrl?: string }) : {};
  navigation.assign(body.redirectUrl ?? "/");
}
