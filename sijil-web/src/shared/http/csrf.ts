export const CSRF_COOKIE = "XSRF-TOKEN";
export const CSRF_HEADER = "X-XSRF-TOKEN";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

export function isUnsafeMethod(method: string): boolean {
  return !SAFE_METHODS.has(method.toUpperCase());
}

export function readCsrfToken(cookies: string = document.cookie): string | undefined {
  for (const cookie of cookies.split(";")) {
    const [name, ...value] = cookie.trim().split("=");
    if (name === CSRF_COOKIE) {
      return decodeURIComponent(value.join("="));
    }
  }
  return undefined;
}

export const csrfMiddleware = {
  onRequest({ request }: { request: Request }): Request {
    const token = readCsrfToken();
    if (token && isUnsafeMethod(request.method)) {
      request.headers.set(CSRF_HEADER, token);
    }
    return request;
  },
};
