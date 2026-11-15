// Server wrapper: this area is for signed-in people and talks to the API, so it is rendered on demand instead of being
// pre-built into the ISR cache at every deploy (which is what used up the hosting plan's ISR write quota).
import ClientLayout from "./layout-client";

export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ClientLayout>{children}</ClientLayout>;
}
