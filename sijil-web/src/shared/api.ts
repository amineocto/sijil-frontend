import createClient from "openapi-fetch";
import { ApiError, networkError } from "@/shared/http/ApiError";
import { csrfMiddleware } from "@/shared/http/csrf";
import type { components, paths } from "@/api/schema";
import { unlessStorageIsUnavailable } from "@/shared/storage";
import { saveOpenDrafts } from "@/shared/drafts";
import { markStoredWorkOwner, RETURN_KEY } from "@/shared/storedWork";

export type Schemas = components["schemas"];
export type TypeStatus = Schemas["TypeStatus"];
export type Definition = Record<string, unknown>;

export const api = createClient<paths>({
  baseUrl: globalThis.location.origin,
  fetch: (request) => globalThis.fetch(request),
});
api.use(csrfMiddleware);

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

export async function call<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw networkError();
  }
  if (result.response.status === 401) {
    redirectToLogin();
  }
  if (!result.response.ok || result.error !== undefined) {
    throw new ApiError(
      result.response.status,
      result.error ?? {},
      result.response.headers.get("X-Correlation-Id") ?? undefined,
    );
  }
  return result.data as T;
}

export async function callWithETag<T>(
  request: Promise<FetchResult<T>>,
): Promise<{ data: T; etag: string }> {
  let etag = "";
  const data = await call(
    request.then((result) => {
      etag = result.response.headers.get("ETag") ?? "";
      return result;
    }),
  );
  return { data, etag };
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export const LOGIN_PATH = "/oauth2/authorization/sijil";

export const navigation = {
  assign(url: string) {
    globalThis.location.assign(url);
  },
};

export { RETURN_KEY } from "@/shared/storedWork";

export function redirectToLogin() {
  const here = globalThis.location.pathname + globalThis.location.search;
  saveOpenDrafts();
  markStoredWorkOwner();
  unlessStorageIsUnavailable(() => {
    if (here !== "/") sessionStorage.setItem(RETURN_KEY, here);
  });
  navigation.assign(LOGIN_PATH);
}

export function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return path?.startsWith("/") && !path.startsWith("//") ? path : null;
  } catch {
    return null;
  }
}
