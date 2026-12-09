import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export async function generateMetadata({ params }: { params: Promise<{ orderId: string }> }): Promise<Metadata> {
  const { orderId } = await params;
  return {
    ...pageMetadata(
      `/receipt/${encodeURIComponent(orderId)}`,
      "Reçu de commande",
      "Consultez ou imprimez le reçu lié à une commande passée auprès d’un restaurant utilisant la plateforme Naklo.",
    ),
    robots: { index: false, follow: false },
  };
}

export default function OrderReceiptLayout({ children }: { children: React.ReactNode }) {
  return children;
}
