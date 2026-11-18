import path from "path";

/** Photos now live in the database (lib/media.ts). This folder only matters for photos uploaded before that: they are still served, and scripts/migrate-media.mjs moves them. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Photos are shrunk in the browser before they are sent (about 100-300 KB), so anything bigger than this is refused. */
export const MAX_UPLOAD_BYTES = 900 * 1024; // also stays under MySQL's smallest default packet size (1 MB)

/** Only accept names we generated: id-random.ext */
export const SAFE_NAME = /^[a-z0-9]+-[a-z0-9]+\.(jpg|png|webp)$/;
