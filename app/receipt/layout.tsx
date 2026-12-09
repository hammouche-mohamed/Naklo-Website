import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reçu de commande",
  description: "Consultez ou imprimez le reçu lié à une commande passée auprès d’un restaurant utilisant la plateforme Naklo.",
  robots: { index: false, follow: false },
};

export default function ReceiptLayout({ children }: { children: React.ReactNode }) {
  return children;
}
