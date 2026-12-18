import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_DIMENSION,
  MAX_ORIGINAL_RECEIPT_BYTES,
  MAX_RECEIPT_BYTES,
  RECEIPT_UPLOAD_HINT,
  fitWithin,
  formatMegabytes,
  needsCompression,
} from "./image-limits";

describe("receipt image limits", () => {
  it("keeps the upload cap safely inside Vercel's 4.5 MB limit, including base64 preview", () => {
    expect(MAX_RECEIPT_BYTES).toBeLessThanOrEqual(3 * 1024 * 1024);
    // base64 of the largest upload plus JSON overhead must fit a 4.5 MB response
    const base64Size = Math.ceil(MAX_RECEIPT_BYTES / 3) * 4;
    expect(base64Size + 64 * 1024).toBeLessThan(4.5 * 1024 * 1024);
  });

  it("still accepts originals up to 10 MB before browser resizing", () => {
    expect(MAX_ORIGINAL_RECEIPT_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_RECEIPT_BYTES).toBeLessThan(MAX_ORIGINAL_RECEIPT_BYTES);
  });

  it("flags files over the upload cap for compression", () => {
    expect(needsCompression({ size: MAX_RECEIPT_BYTES })).toBe(false);
    expect(needsCompression({ size: MAX_RECEIPT_BYTES + 1 })).toBe(true);
    expect(needsCompression({ size: 8 * 1024 * 1024 })).toBe(true);
  });

  it("fits dimensions inside the max while preserving aspect ratio", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: MAX_IMAGE_DIMENSION, height: 1350 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1350, height: MAX_IMAGE_DIMENSION });
    expect(fitWithin(1200, 900)).toEqual({ width: 1200, height: 900 });
    expect(fitWithin(100, 50, 200)).toEqual({ width: 100, height: 50 });
  });

  it("describes the limit accurately in the uploader copy", () => {
    expect(formatMegabytes(MAX_ORIGINAL_RECEIPT_BYTES)).toBe("10");
    expect(formatMegabytes(MAX_RECEIPT_BYTES)).toBe("2.5");
    expect(RECEIPT_UPLOAD_HINT).toContain("10 MB");
    expect(RECEIPT_UPLOAD_HINT).toContain("2.5 MB");
    expect(RECEIPT_UPLOAD_HINT).not.toContain("up to 10 MB original only");
  });
});
