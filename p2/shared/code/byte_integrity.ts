import { createHash, timingSafeEqual } from "node:crypto";
import { reject } from "./boundary.ts";

/** Raw SHA-256 bytes only. No digest text, JSON or tuple encoding is prescribed here. */
export function sha256_bytes(bytes: Uint8Array): Uint8Array {
  return createHash("sha256").update(bytes).digest();
}

export function check_exact_readback(written: Uint8Array, readback: Uint8Array): void {
  const context = { module: "data_declaration_and_generation", operation: "WRITE_ALL_FILES_AND_EXACT_HASH_READBACK" } as const;
  if (written.byteLength !== readback.byteLength || !timingSafeEqual(written, readback)) {
    reject(context, "READBACK_BYTES_MISMATCH", "Readback must contain the exact written bytes");
  }
  if (!timingSafeEqual(sha256_bytes(written), sha256_bytes(readback))) {
    reject(context, "READBACK_HASH_MISMATCH", "Readback SHA-256 must equal the written-byte SHA-256");
  }
}
