"use client";

import { useState } from "react";

interface Props {
  id: string;
  name: string;
  categoryName?: string;
  initialStock: number | null;
}

export default function StockRow({ id, name, categoryName, initialStock }: Props) {
  const [stock, setStock] = useState<number | null>(initialStock);
  const [updating, setUpdating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const doUpdate = async (next: number | null) => {
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/menu/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStock(next);
        setMsg("Updated");
      } else {
        setMsg(data.error || "Failed to update");
      }
    } catch (e) {
      setMsg("Network error");
    } finally {
      setUpdating(false);
      window.setTimeout(() => setMsg(null), 2000);
    }
  };

  return (
    <div className="grid grid-cols-[1fr_auto_auto] gap-sm items-center rounded-3xl border border-outline-variant bg-surface-container-lowest p-md">
      <div>
        <p className="font-bold">{name}</p>
        {categoryName && <p className="text-sm text-on-surface-variant">{categoryName}</p>}
      </div>

      <div className="text-right">
        <p className="text-sm text-on-surface-variant">Stock</p>
        <p className="font-bold">{stock === null ? "Unlimited" : stock}</p>
      </div>

      <div className="flex items-center gap-xs">
        {stock !== null ? (
          <>
            <button disabled={updating} onClick={() => doUpdate(Math.max(0, (stock ?? 0) - 1))} className="px-sm py-xs rounded-lg bg-white/5">-</button>
            <button disabled={updating} onClick={() => doUpdate((stock ?? 0) + 1)} className="px-sm py-xs rounded-lg bg-white/5">+</button>
            <button disabled={updating} onClick={() => doUpdate(null)} className="px-sm py-xs rounded-lg bg-red-600 text-white">Disable</button>
          </>
        ) : (
          <button disabled={updating} onClick={() => doUpdate(10)} className="px-sm py-xs rounded-lg bg-primary text-white">Enable</button>
        )}
        {msg && <span className="text-sm text-slate-200 ml-2">{msg}</span>}
      </div>
    </div>
  );
}
