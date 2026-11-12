"use client";

import StaffShell from "@/components/staff/StaffShell";
import { AlertsProvider, useAlerts } from "@/lib/staff/alerts";
import { useStaffT } from "@/lib/staff/i18n";

function WaiterChrome({ children }: { children: React.ReactNode }) {
  const { t } = useStaffT();
  const { unread } = useAlerts();
  return (
    <StaffShell
      roleLabel="Service"
      nav={[
        { href: "/pos", icon: "table_restaurant", label: t("floor"), exact: true },
        { href: "/pos/orders", icon: "receipt_long", label: t("orders") },
        { href: "/pos/reservations", icon: "event_seat", label: t("reservations") },
        { href: "/pos/alerts", icon: "notifications", label: t("alerts"), badge: unread },
      ]}
    >
      {children}
    </StaffShell>
  );
}

export default function WaiterLayout({ children }: { children: React.ReactNode }) {
  return (
    <AlertsProvider role="WAITER">
      <WaiterChrome>{children}</WaiterChrome>
    </AlertsProvider>
  );
}
