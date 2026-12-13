import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

// The picture chat apps and social networks show when a link to the site is shared (Twitter / X uses it too)
export const alt = "Naklo  -  Menu QR, cuisine et caisse pour restaurants";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// the same brand files as the app icons (lib/brandIcon.tsx): orange on white
const brand = (file: string) => `data:image/png;base64,${readFileSync(join(process.cwd(), "public", "brand", file)).toString("base64")}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand("naklo-icon.png")} width={246} height={220} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand("naklo-wordmark.png")} width={559} height={160} alt="Naklo" style={{ marginLeft: 40 }} />
        </div>
        <div style={{ display: "flex", marginTop: 72, fontSize: 44, color: "#17130f" }}>Menu QR, cuisine et caisse pour restaurants</div>
      </div>
    ),
    size
  );
}
