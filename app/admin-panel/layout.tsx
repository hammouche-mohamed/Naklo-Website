import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Naklo Admin Panel  -  Platform Management",
  description: "Naklo platform control center  -  manage all restaurants, subscriptions, and system health.",
  robots: { index: false, follow: false, noarchive: true },
};

export const dynamic = "force-dynamic";

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
