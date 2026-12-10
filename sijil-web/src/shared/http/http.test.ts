import { describe, expect, it } from "vitest";
import { ApiError, networkError } from "@/shared/http/ApiError";
import { CSRF_HEADER, csrfMiddleware, isUnsafeMethod, readCsrfToken } from "@/shared/http/csrf";

describe("CSRF", () => {
  it("reads the token from the XSRF-TOKEN cookie", () => {
    expect(readCsrfToken("a=1; XSRF-TOKEN=abc%3D%3D; b=2")).toBe("abc==");
    expect(readCsrfToken("a=1")).toBeUndefined();
  });

  it("treats only GET, HEAD, OPTIONS and TRACE as safe", () => {
    expect(["GET", "head", "OPTIONS", "TRACE"].some(isUnsafeMethod)).toBe(false);
    expect(["POST", "PUT", "PATCH", "delete"].every(isUnsafeMethod)).toBe(true);
  });

  it("middleware adds the token to unsafe requests only", () => {
    document.cookie = "XSRF-TOKEN=token-1";
    const post = csrfMiddleware.onRequest({
      request: new Request("http://localhost/api/x", { method: "POST" }),
    });
    const get = csrfMiddleware.onRequest({ request: new Request("http://localhost/api/x") });
    expect(post.headers.get(CSRF_HEADER)).toBe("token-1");
    expect(get.headers.get(CSRF_HEADER)).toBeNull();
  });
});

describe("ApiError", () => {
  it("takes the message, the reference and the field errors of a problem", () => {
    const error = new ApiError(400, {
      detail: "Un ou plusieurs champs sont invalides.",
      correlationId: "c1f6-0002",
      errors: [
        { field: "title", code: "NOT_BLANK" },
        { field: "title", code: "SIZE" },
      ],
    });
    expect(error.message).toBe("Un ou plusieurs champs sont invalides.");
    expect(error.correlationId).toBe("c1f6-0002");
    expect(error.errorsByField()).toEqual({ title: ["NOT_BLANK", "SIZE"] });
  });

  it("falls back to the reference header and a generic message", () => {
    const error = new ApiError(502, {}, "c1f6-0003");
    expect(error.correlationId).toBe("c1f6-0003");
    expect(error.message).toBe("Une erreur inattendue est survenue.");
  });

  it("reports an unreachable service with status 0", () => {
    expect(networkError().status).toBe(0);
    expect(networkError().message).toContain("injoignable");
  });
});
