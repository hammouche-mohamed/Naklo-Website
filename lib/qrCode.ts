/**
 * A table's QR / NFC link is /scan/<key>. The key is the table's own id until the platform re-issues it with a typed code.
 * Table QR codes are physical (printed stands, NFC cards we issue): the owner can print them but never change them.
 * (No database here: this file is also used by browser code.)
 */
export const qrKey = (t: { id: string; qrCode?: string | null }) => t.qrCode || t.id;

/** What a typed code may look like: 6-60 characters, lowercase letters, digits and hyphens (not at the start or end). */
export const QR_CODE_RE = /^[a-z0-9](?:[a-z0-9-]{4,58})[a-z0-9]$/;
const RESERVED = new Set(["takeaway"]);

/**
 * A typed code is not a password, but it must not be just a table number: someone could order for that table from home.
 * At least 10 characters with 2 digits, 3 letters and 6 different characters; no character 4 times in a row; no run of 5 like 12345 or abcde.
 */
export function qrCodeIsWeak(code: string): boolean {
  const digits = (code.match(/\d/g) ?? []).length;
  const letters = (code.match(/[a-z]/g) ?? []).length;
  const distinct = new Set(code.replace(/-/g, "")).size;
  return code.length < 10 || digits < 2 || letters < 3 || distinct < 6 || /(.)\1\1\1/.test(code) || hasRun(code);
}

/** 5 characters in a row that follow the alphabet or the digits, up or down (abcde, 12345, 54321). */
function hasRun(code: string): boolean {
  const seq = "0123456789abcdefghijklmnopqrstuvwxyz";
  const flat = code.replace(/-/g, "");
  for (let i = 0; i + 4 < flat.length; i++) {
    const w = flat.slice(i, i + 5);
    if (seq.includes(w) || seq.includes([...w].reverse().join(""))) return true;
  }
  return false;
}

export function qrCodeProblem(code: string): "format" | "reserved" | "weak" | null {
  if (!QR_CODE_RE.test(code) || code.includes("--")) return "format";
  if (RESERVED.has(code)) return "reserved";
  if (qrCodeIsWeak(code)) return "weak";
  return null;
}
