import SideNav from "@/components/shared/SideNav";
import TopBar from "@/components/shared/TopBar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-on-surface font-body-md overflow-hidden h-screen flex">
      {/* SideNav is fixed w-64 (256px) */}
      <SideNav />
      <main className="flex-1 flex flex-col h-screen relative" style={{ marginLeft: "256px" }}>
        {/* TopBar is sticky 72px tall */}
        <TopBar />
        <div className="flex-1 overflow-y-auto custom-scrollbar" style={{ padding: "40px 48px" }}>
          {children}
        </div>
      </main>
    </div>
  );
}
