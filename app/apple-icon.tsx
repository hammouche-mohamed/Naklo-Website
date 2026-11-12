import { brandIcon } from "@/lib/brandIcon";

// Home-screen icon on iPhone / iPad
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return brandIcon(180, { scale: 0.7 });
}
