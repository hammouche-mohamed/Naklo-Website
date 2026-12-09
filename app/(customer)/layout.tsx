import type { Metadata } from "next";
import PageFade from "@/components/shared/PageFade";
import OfflineStrip from "@/components/guest/OfflineStrip";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// rendered on demand (not stored in the ISR cache at every deploy)
export const dynamic = "force-dynamic";

// Customer pages manage their own header and bottom bar; the layout only fades routes in.
export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <OfflineStrip />
      <PageFade>{children}</PageFade>
    </>
  );
}
