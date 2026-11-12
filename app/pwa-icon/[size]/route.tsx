import { brandIcon } from "@/lib/brandIcon";

/** Icons for the installable app: /pwa-icon/192, /pwa-icon/512 and /pwa-icon/maskable (extra margin for round crops). */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (size === "maskable") return brandIcon(512, { scale: 0.5 });
  if (size === "192") return brandIcon(192, { scale: 0.7 });
  if (size === "512") return brandIcon(512, { scale: 0.7 });
  return new Response("Not found", { status: 404 });
}
