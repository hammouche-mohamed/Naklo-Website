import { prisma } from "@/lib/db";

export type NotificationType =
  | "new_order"
  | "order_completed"
  | "order_ready"
  | "order_cancelled"
  | "order_paid"
  | "low_stock"
  | "staff_login"
  | "waiter_call"
  | "staff_announcement"
  | "announcement_sent"
  | "table_reserved"
  | "table_freed"
  | "table_occupied"
  | "late_order"
  | "review_new"
  | "support_reply";

const NOTIF_META: Record<
  NotificationType,
  {
    icon: string;
    color: string;
    settingKey?: keyof {
      notifNewOrder: boolean;
      notifLowStock: boolean;
      notifStaffLogin: boolean;
    };
  }
> = {
  new_order: { icon: "receipt_long", color: "#ea580c", settingKey: "notifNewOrder" },
  order_completed: { icon: "receipt_long", color: "#16a34a", settingKey: "notifNewOrder" },
  order_ready: { icon: "room_service", color: "#16a34a", settingKey: "notifNewOrder" },
  order_cancelled: { icon: "cancel", color: "#dc2626", settingKey: "notifNewOrder" },
  order_paid: { icon: "payments", color: "#0891b2", settingKey: "notifNewOrder" },
  low_stock: { icon: "inventory_2", color: "#0891b2", settingKey: "notifLowStock" },
  staff_login: { icon: "badge", color: "#7c3aed", settingKey: "notifStaffLogin" },
  waiter_call: { icon: "room_service", color: "#dc2626" },
  staff_announcement: { icon: "admin_panel_settings", color: "#f59e0b" },
  announcement_sent: { icon: "admin_panel_settings", color: "#0b69e0" },
  table_reserved: { icon: "event_seat", color: "#7c3aed", settingKey: "notifNewOrder" },
  table_freed: { icon: "table_restaurant", color: "#16a34a", settingKey: "notifNewOrder" },
  table_occupied: { icon: "table_restaurant", color: "#ea580c", settingKey: "notifNewOrder" },
  late_order: { icon: "timer", color: "#dc2626" },
  review_new: { icon: "star", color: "#f59e0b" },
  support_reply: { icon: "support_agent", color: "#0b69e0" },
};

export async function createNotification({
  restaurantId,
  restaurantSlug,
  type,
  title,
  description,
  recipientRole,
  tableId,
  orderId,
  targetStaffId,
}: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  type: NotificationType;
  title: string;
  description: string;
  recipientRole?: string | null;
  tableId?: string | null;
  orderId?: string | null;
  /** only this waiter should see it */
  targetStaffId?: string | null;
}) {
  if (!restaurantId && !restaurantSlug) {
    console.error("[createNotification] missing restaurant identifier", { type, title, description, recipientRole });
    return null;
  }

  const restaurant = restaurantId
    ? await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    : await prisma.restaurant.findUnique({ where: { slug: restaurantSlug! } });

  if (!restaurant) {
    console.error("[createNotification] invalid restaurant reference", {
      restaurantId,
      restaurantSlug,
      type,
      title,
      description,
      recipientRole,
    });
    return null;
  }

  const meta = NOTIF_META[type];
  if (!meta) {
    console.error("[createNotification] unknown notification type", { type, restaurantId, restaurantSlug, title, description, recipientRole });
    return null;
  }

  if (meta.settingKey) {
    const settings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: restaurant.id },
    });
    if (settings && !settings[meta.settingKey]) return null;
  }

  return prisma.notification.create({
    data: {
      restaurantId: restaurant.id,
      recipientRole,
      tableId: tableId ?? null,
      orderId: orderId ?? null,
      targetStaffId: targetStaffId ?? null,
      type,
      title,
      description,
      icon: meta.icon,
      color: meta.color,
    },
  });
}
