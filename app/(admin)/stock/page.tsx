import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import InventoryManager from "@/components/InventoryManager";

async function fetchInventory(restaurantId: string) {
  return await prisma.inventoryItem.findMany({ where: { restaurantId }, orderBy: { name: "asc" } });
}

export default async function StockPage() {
  const session = await getSession();
  if (!session || !session.restaurantId) {
    redirect("/login");
  }

  const items = await fetchInventory(session.restaurantId);

  return (
    <div className="space-y-lg">
      <header className="flex items-center justify-between gap-md mb-lg">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-on-surface-variant">Inventory</p>
          <h1 className="text-3xl font-bold">Consumables Stock</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Manage drink, bread, sauce and other consumable stock items separate from menu dishes.</p>
        </div>
      </header>

      <div className="rounded-3xl border border-outline-variant bg-surface-container-lowest p-lg">
        <InventoryManager initialItems={items} />
      </div>
    </div>
  );
}
