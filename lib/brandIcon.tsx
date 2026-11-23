import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

/**
 * Naklo app icon: the N-with-fork mark (public/brand/naklo-icon.png) on a white tile.
 * `scale` is the share of the tile the mark occupies (smaller for "maskable" icons, which phones crop into circles).
 */
const MARK_RATIO = 1080 / 967; // naklo-icon.png (trimmed)
// the icon used to have a margin: the scales below were chosen for that picture, so keep the mark the same size on the tile
const WAS_PADDED = 1080 / 1272;
let markSrc: string | null = null;
const mark = () => (markSrc ??= `data:image/png;base64,${readFileSync(join(process.cwd(), "public", "brand", "naklo-icon.png")).toString("base64")}`);

export function brandIcon(size: number, opts: { scale?: number; radius?: number } = {}) {
  const scale = opts.scale ?? 0.66;
  const radius = opts.radius ?? 0;
  const h = Math.round((size * scale * WAS_PADDED) / MARK_RATIO);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", borderRadius: radius }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mark()} width={Math.round(h * MARK_RATIO)} height={h} alt="" />
      </div>
    ),
    { width: size, height: size }
  );
}
