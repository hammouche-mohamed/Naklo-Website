import PageFade from "@/components/shared/PageFade";

// Customer pages manage their own header and bottom bar; the layout only fades routes in.
export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <PageFade>{children}</PageFade>;
}
