/**
 * Blob helpers.
 * @packageDocumentation
 */

/**
 * Creates a blob from text or binary data.
 * @param data - Source data.
 * @returns Blob.
 */
export function createBlob(data: string): Blob
export function createBlob(data: ArrayBuffer): Blob
export function createBlob(data: Uint8Array): Blob;
export function createBlob(data: ArrayBuffer | Uint8Array | string): Blob {
  const type = resolveBlobType(data);
  const payload = resolvePayload(data);
  const blob = new Blob([payload], { type });
  return blob;
}

/**
 * Gets blob content from source data.
 * @param data - Source data.
 * @returns Blob content.
 */
function resolvePayload(data: ArrayBuffer | Uint8Array | string) {
  if (typeof data === "string" || data instanceof ArrayBuffer) {
    return data;
  }
  return data.slice().buffer;
}

/**
 * Gets the MIME type for source data.
 * @param data - Source data.
 * @returns MIME type.
 */
function resolveBlobType(data: ArrayBuffer | Uint8Array | string): string {
  if (typeof data === "string") {
    return "text/plain";
  }
  if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
    return "image/png";
  }

  return "";
}
