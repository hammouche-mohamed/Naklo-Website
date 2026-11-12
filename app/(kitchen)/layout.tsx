"use client";

import StaffShell from "@/components/staff/StaffShell";
import { AlertsProvider, useAlerts } from "@/lib/staff/alerts";
import { useStaffT } from "@/lib/staff/i18n";
import { useStaffFlags } from "@/lib/staff/flags";

function KitchenChrome({ children }: { children: React.ReactNode }) {
  const { t } = useStaffT();
  const { unread } = useAlerts();
  const { stockEnabled } = useStaffFlags();
  return (
    <StaffShell
      roleLabel={t("kitchen")}
      nav={[
        { href: "/kitchen/display", icon: "receipt_long", label: t("board") },
        { href: "/kitchen/prep", icon: "checklist", label: t("prepNav") },
        { href: "/kitchen/menu", icon: "menu_book", label: stockEnabled ? t("menuStock") : t("dishes") },
        { href: "/kitchen/alerts", icon: "notifications", label: t("alerts"), badge: unread },
      ]}
    >
      {children}
    </StaffShell>
  );
}

export default function KitchenLayout({ children }: { children: React.ReactNode }) {
  return (
    <AlertsProvider role="KITCHEN">
      <KitchenChrome>{children}</KitchenChrome>
    </AlertsProvider>
  );
}
