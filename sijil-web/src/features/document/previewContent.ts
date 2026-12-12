export const DOWNLOAD_ONLY = "application/octet-stream";

const SIGNATURES: [string, number[]][] = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
];

export async function recognisedContent(blob: Blob): Promise<Blob> {
  const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  const type =
    SIGNATURES.find(([, bytes]) => bytes.every((byte, i) => head[i] === byte))?.[0] ??
    DOWNLOAD_ONLY;
  return new Blob([blob], { type });
}
