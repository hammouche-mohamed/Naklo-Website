"use client";

import ReservationsView from "@/components/staff/ReservationsView";

/** Reservations are taken by phone: the cashier writes them down here (there is no online booking). */
export default function CashierReservationsPage() {
  return <ReservationsView mode="waiter" />;
}
