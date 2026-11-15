import { prisma } from "@/lib/db";

export { qrKey, qrCodeProblem, QR_CODE_RE } from "@/lib/qrCode";

/** The table behind a scanned link. Once a table has a typed code, its old id-based link stops working. */
export async function findTableByScan(key: string) {
  const include = { restaurant: { select: { slug: true } } } as const;
  const byCode = await prisma.table.findUnique({ where: { qrCode: key }, include });
  if (byCode) return byCode;
  return prisma.table.findFirst({ where: { id: key, qrCode: null }, include });
}
