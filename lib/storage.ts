/** Photos live in the database (lib/media.ts). What the upload route accepts: */
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Photos are shrunk in the browser before they are sent (about 100-300 KB), so anything bigger than this is refused. */
export const MAX_UPLOAD_BYTES = 900 * 1024; // also stays under MySQL's smallest default packet size (1 MB)
