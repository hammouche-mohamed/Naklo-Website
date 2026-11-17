"use client";

import StaffShell from "@/components/staff/StaffShell";
import { CASHIER_TXT } from "@/components/cashier/text";
import { useStaffT } from "@/lib/staff/i18n";

export default function CashierLayout({ children }: { children: React.ReactNode }) {
  const { lang } = useStaffT();
  const x = CASHIER_TXT[lang];
  return (
    <StaffShell
      roleLabel={x.role}
      nav={[
        { href: "/caisse", icon: "point_of_sale", label: x.navPay, exact: true },
        { href: "/caisse/floor", icon: "table_restaurant", label: x.navFloor },
        { href: "/caisse/reservations", icon: "event_seat", label: x.navReservations },
        { href: "/caisse/till", icon: "payments", label: x.navTill },
        { href: "/caisse/history", icon: "receipt_long", label: x.navReceipts },
      ]}
    >
      {children}
    </StaffShell>
  );
}
