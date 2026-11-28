import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Browser-side SHA-256 of a local file, as lowercase hex.
 *
 * Used by package-distribution surfaces (agent/plugin/skill archives) that
 * record integrity evidence next to a Drive locator. Returns `null` when the
 * platform cannot digest (no WebCrypto, or an unreadable file): the caller still
 * uploads and simply records no checksum, which is the same state a
 * catalog-reference package has before an upload.
 */
export async function sha256Hex(file: File): Promise<string | null> {
  try {
    if (!globalThis.crypto?.subtle) {
      return null;
    }
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}
