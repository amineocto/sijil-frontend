export interface Access {
  purpose?: string;
  breakGlassReason?: string;
}

export function accessHeaders(access: Access): Record<string, string> {
  const headers: Record<string, string> = {};
  const purpose = access.purpose?.trim();
  const reason = access.breakGlassReason?.trim();
  if (purpose) headers["X-Access-Purpose"] = encodeURIComponent(purpose);
  if (reason) headers["X-Break-Glass-Reason"] = encodeURIComponent(reason);
  return headers;
}
