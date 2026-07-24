"use client";

import { useEffect, useState } from "react";
import SideNav from "@/components/shared/SideNav";
import TopBar from "@/components/shared/TopBar";
import { useLanguage } from "@/lib/LanguageContext";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { rtl } = useLanguage();
  const [ownerRole, setOwnerRole] = useState<string | undefined>(undefined);

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.session) {
            setOwnerRole(data.session.selectedRole || data.session.role);
          }
        }
      } catch (err) {
        console.error("Failed to load session:", err);
      }
    }
    loadSession();
  }, []);

  return (
    <div className="bg-background text-on-surface font-body-md overflow-hidden h-screen flex">
      {/* SideNav is fixed w-64 (256px) */}
      <SideNav />
      <main
        className="flex-1 flex flex-col h-screen relative print:ml-0 print:mr-0"
        style={{
          marginLeft: rtl ? "0" : "256px",
          marginRight: rtl ? "256px" : "0",
        }}
      >
        {/* TopBar is sticky 72px tall */}
        <TopBar ownerRole={ownerRole} />
        <div className="flex-1 overflow-y-auto custom-scrollbar" style={{ padding: "40px 48px" }}>
          {children}
        </div>
      </main>
    </div>
  );
}
