// Server wrapper: this area is for signed-in people and talks to the API, so it is rendered on demand instead of being
// pre-built into the ISR cache at every deploy (which is what used up the hosting plan's ISR write quota).
import type { Metadata } from "next";
import ClientLayout from "./layout-client";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ClientLayout>{children}</ClientLayout>;
}
