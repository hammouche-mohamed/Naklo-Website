// Server wrapper: the till is for signed-in staff and talks to the API, so it is rendered on demand.
import type { Metadata } from "next";
import ClientLayout from "./layout-client";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ClientLayout>{children}</ClientLayout>;
}
