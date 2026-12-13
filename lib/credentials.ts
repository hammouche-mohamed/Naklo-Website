import { randomBytes, randomInt } from "crypto";

/** Unambiguous characters (no 0/O, 1/I) for codes people type on a tablet */
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const randomCode = (n = 6) => Array.from({ length: n }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/** One-time password shown to the platform admin once */
export const tempPassword = () => randomBytes(12).toString("base64url");
