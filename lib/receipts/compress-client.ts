/**
 * Browser-side receipt image resizing (used by the web receipt panel).
 * Runs only in the browser (canvas + createImageBitmap). Photos that already
 * fit under the upload limit are returned unchanged.
 */
import {
  MAX_IMAGE_DIMENSION,
  MAX_RECEIPT_BYTES,
  MIN_IMAGE_DIMENSION,
  fitWithin,
} from "./image-limits";

function jpegName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "receipt";
  return `${base}.jpg`;
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Return a File that fits under MAX_RECEIPT_BYTES. If the browser cannot
 * decode or compress the image, the original file is returned and the server
 * rejects it with a clear message when it is over the limit.
 */
export async function prepareReceiptFile(file: File): Promise<File> {
  if (file.size <= MAX_RECEIPT_BYTES) return file;
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    let maxDim = MAX_IMAGE_DIMENSION;
    for (let attempt = 0; attempt < 4; attempt++) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, maxDim);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return file;
      // White background so transparent PNGs don't turn black in JPEG.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of [0.85, 0.7, 0.55, 0.4]) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= MAX_RECEIPT_BYTES) {
          return new File([blob], jpegName(file.name), {
            type: "image/jpeg",
            lastModified: Date.now(),
          });
        }
      }
      maxDim = Math.max(MIN_IMAGE_DIMENSION, Math.round(maxDim * 0.7));
    }
    return file;
  } finally {
    bitmap.close();
  }
}
