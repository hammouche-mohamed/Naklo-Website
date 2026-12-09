import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    ...pageMetadata(
      `/receipt/bill/${encodeURIComponent(id)}`,
      "Ticket de caisse",
      "Consultez et imprimez le ticket correspondant à une addition enregistrée dans la caisse du restaurant.",
    ),
    robots: { index: false, follow: false },
  };
}

export default function BillReceiptLayout({ children }: { children: React.ReactNode }) {
  return children;
}
