export const VALID_ORDER_TRANSITIONS: Record<string, string[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  delayed: ["preparing", "cancelled"],
  completed: ["ready"],
};

export function canTransitionOrder(from: string, to: string): boolean {
  return (VALID_ORDER_TRANSITIONS[from] ?? []).includes(to);
}

export function publicCancelledOrder(order: { id: string; status: string; orderType: string }) {
  return { id: order.id, status: order.status, orderType: order.orderType };
}

export function aggregateInventoryNeeds(
  lines: { menuItemId: string; qty: number }[],
  packs: Map<string, { id: string; qty: number }[]>
) {
  const take = new Map<string, number>();
  for (const line of lines) {
    const pack = packs.get(line.menuItemId) ?? [];
    if (pack.length) {
      for (const item of pack) take.set(item.id, (take.get(item.id) ?? 0) + item.qty * line.qty);
    } else {
      take.set(line.menuItemId, (take.get(line.menuItemId) ?? 0) + line.qty);
    }
  }
  return take;
}
