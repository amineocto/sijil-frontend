export interface Access {
  purpose?: string;
  breakGlassReason?: string;
}

export function accessHeaders(access: Access): Record<string, string> {
  const headers: Record<string, string> = {};
  if (access.purpose?.trim()) headers["X-Access-Purpose"] = access.purpose.trim();
  if (access.breakGlassReason?.trim())
    headers["X-Break-Glass-Reason"] = access.breakGlassReason.trim();
  return headers;
}
