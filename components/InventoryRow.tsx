"use client";

import { useState } from "react";

interface Props {
  id: string;
  name: string;
  unit?: string | null;
  initialStock: number | null;
  onDelete?: (id: string) => void;
}

export default function InventoryRow({ id, name, unit, initialStock, onDelete }: Props) {
  const [stock, setStock] = useState<number | null>(initialStock);
  const [updating, setUpdating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const doUpdate = async (next: number | null) => {
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/inventory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStock(next);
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

  const doDelete = async () => {
    setConfirmOpen(false);
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/inventory/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onDelete?.(id);
      } else {
        setMsg(data.error || "Failed to delete");
      }
    } catch (e) {
      setMsg("Network error");
    } finally {
      setUpdating(false);
      window.setTimeout(() => setMsg(null), 2000);
    }
  };

  return (
    <>
      <div className="grid grid-cols-[1fr_auto_auto] gap-sm items-center rounded-3xl border border-outline-variant bg-surface-container-lowest p-md">
      <div>
        <p className="font-bold">{name}</p>
        {unit && <p className="text-sm text-on-surface-variant">{unit}</p>}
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
            <button disabled={updating} onClick={() => setConfirmOpen(true)} className="px-sm py-xs rounded-lg bg-surface-held text-error">Delete</button>
          </>
        ) : (
          <>
            <button disabled={updating} onClick={() => doUpdate(10)} className="px-sm py-xs rounded-lg bg-primary text-white">Enable</button>
            <button disabled={updating} onClick={() => setConfirmOpen(true)} className="px-sm py-xs rounded-lg bg-surface-held text-error">Delete</button>
          </>
        )}
      </div>
    </div>

    {confirmOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-8">
        <div className="w-full max-w-2xl min-w-[360px] rounded-3xl bg-surface-container p-8 shadow-2xl ring-1 ring-surface-variant/40">
          <div className="space-y-6">
            <div>
              <h3 className="text-2xl font-bold">Delete inventory item?</h3>
              <p className="mt-4 text-sm leading-7 text-on-surface-variant">
                This will permanently remove “{name}” from inventory. Are you sure you want to continue?
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex justify-center rounded-full border border-outline-variant bg-surface-container-high px-6 py-3 text-sm font-semibold text-on-surface-variant transition hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={doDelete}
                className="inline-flex justify-center rounded-full bg-error px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
  </>
);
}
