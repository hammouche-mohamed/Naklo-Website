import path from "path";

/** Where uploaded images live. Outside /public so they are served after `next build` too. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

/** Only accept names we generated: id-random.ext */
export const SAFE_NAME = /^[a-z0-9]+-[a-z0-9]+\.(jpg|png|webp)$/;
