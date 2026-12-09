import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ticket de caisse",
  description: "Consultez et imprimez le ticket correspondant à une addition enregistrée dans la caisse du restaurant.",
  robots: { index: false, follow: false },
};

export default function BillReceiptLayout({ children }: { children: React.ReactNode }) {
  return children;
}
