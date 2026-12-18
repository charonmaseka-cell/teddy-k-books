/**
 * Receipt image limits for the web uploader. Pure functions.
 *
 * Vercel serverless functions cap request and response bodies at 4.5 MB.
 * The web uploader sends the receipt to a server action and receives a
 * base64 preview back, so the uploaded image is capped at 2.5 MB (base64 is
 * ~1.33× larger, keeping the response safely under 4.5 MB). Larger original
 * photos (up to 10 MB) are resized in the browser before upload.
 *
 * The WhatsApp flow downloads media server-side and is not bound by this.
 */
export const MAX_RECEIPT_BYTES = Math.floor(2.5 * 1024 * 1024);
export const MAX_ORIGINAL_RECEIPT_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1800;
export const MIN_IMAGE_DIMENSION = 800;

/** Scale (width, height) down so the longer side is at most maxDim. Never upscales. */
export function fitWithin(
  width: number,
  height: number,
  maxDim: number = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxDim || longest === 0) return { width, height };
  const scale = maxDim / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** True when the file must be resized in the browser before upload. */
export function needsCompression(file: { size: number }): boolean {
  return file.size > MAX_RECEIPT_BYTES;
}

export function formatMegabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return Number.isInteger(mb) ? `${mb}` : mb.toFixed(1);
}

/** Copy shown under the receipt uploader. */
export const RECEIPT_UPLOAD_HINT = `JPG, PNG, WEBP or GIF — up to ${formatMegabytes(
  MAX_ORIGINAL_RECEIPT_BYTES,
)} MB original. Larger photos are resized in your browser to fit the ${formatMegabytes(
  MAX_RECEIPT_BYTES,
)} MB upload limit.`;
