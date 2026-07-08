"use client";

import { useState } from "react";
import InventoryRow from "./InventoryRow";

interface InventoryItem {
  id: string;
  name: string;
  unit?: string | null;
  stock: number | null;
}

export default function InventoryManager({ initialItems }: { initialItems: InventoryItem[] }) {
  const [items, setItems] = useState<InventoryItem[]>(initialItems || []);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [stock, setStock] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const addItem = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!name.trim()) return setErr("Name is required");
    setErr(null);
    setLoading(true);
    try {
      const payload: any = { name: name.trim(), unit: unit.trim() || null };
      if (stock.trim() === "") payload.stock = null;
      else payload.stock = parseInt(stock, 10);

      const res = await fetch("/api/admin/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to create");
      } else {
        setItems([data.item, ...items]);
        setName(""); setUnit(""); setStock("");
      }
    } catch (e) {
      setErr("Network error");
    } finally {
      setLoading(false);
      setTimeout(() => setErr(null), 2500);
    }
  };

  return (
    <div className="space-y-lg">
      <form onSubmit={addItem} className="grid grid-cols-3 gap-md items-end mb-md">
        <div>
          <label className="text-sm text-on-surface-variant">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full p-sm rounded-lg border border-outline-variant bg-surface-container-low" />
        </div>
        <div>
          <label className="text-sm text-on-surface-variant">Unit</label>
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="bottle / loaf / kg" className="w-full p-sm rounded-lg border border-outline-variant bg-surface-container-low" />
        </div>
        <div>
          <label className="text-sm text-on-surface-variant">Stock (leave empty for unlimited)</label>
          <input value={stock} onChange={(e) => setStock(e.target.value)} className="w-full p-sm rounded-lg border border-outline-variant bg-surface-container-low" />
        </div>
        <div className="col-span-3 flex items-center gap-md">
          <button type="submit" disabled={loading} className="px-lg py-sm bg-primary text-white rounded-lg font-bold">Add item</button>
          {err && <p className="text-sm text-error">{err}</p>}
        </div>
      </form>

      <div className="space-y-md">
        {items.map((it) => (
          <InventoryRow
            key={it.id}
            id={it.id}
            name={it.name}
            unit={it.unit}
            initialStock={it.stock}
            onDelete={(id) => setItems((current) => current.filter((item) => item.id !== id))}
          />
        ))}
      </div>
    </div>
  );
}
