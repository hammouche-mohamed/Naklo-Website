"use client";

import { useState, useEffect } from "react";

export default function StaffPage() {
  const [kitchenCode, setKitchenCode] = useState("");
  const [waiterCode, setWaiterCode] = useState("");
  const [editKitchen, setEditKitchen] = useState("");
  const [editWaiter, setEditWaiter] = useState("");
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<"kitchen" | "waiter" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const loadCodes = async () => {
      try {
        const res = await fetch("/api/admin/settings");
        if (res.ok) {
          const data = await res.json();
          const r = data.restaurant;
          setKitchenCode(r.kitchenCode ?? "");
          setWaiterCode(r.waiterCode ?? "");
          setEditKitchen(r.kitchenCode ?? "");
          setEditWaiter(r.waiterCode ?? "");
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    loadCodes();
  }, []);
  const handleSaveCode = async (role: "kitchen" | "waiter", newCode: string) => {
    const trimmedCode = newCode.trim() || "";
    
    // Store previous values for rollback
    const prevDisplayCode = role === "kitchen" ? kitchenCode : waiterCode;
    const prevEditCode = role === "kitchen" ? editKitchen : editWaiter;
    
    // Optimistic update - update UI immediately
    if (role === "kitchen") {
      setKitchenCode(trimmedCode);
      setEditKitchen(trimmedCode);
    } else {
      setWaiterCode(trimmedCode);
      setEditWaiter(trimmedCode);
    }
    
    setIsSaving(role);
    try {
      const payload = role === "kitchen" 
        ? { kitchenCode: trimmedCode }
        : { waiterCode: trimmedCode };

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showToast("✅ Staff access code updated successfully!");
      } else {
        const data = await res.json();
        showToast(`❌ ${data.error || "Failed to update code."}`);
        // Revert optimistic update on error
        if (role === "kitchen") {
          setKitchenCode(prevDisplayCode);
          setEditKitchen(prevEditCode);
        } else {
          setWaiterCode(prevDisplayCode);
          setEditWaiter(prevEditCode);
        }
      }
    } catch {
      showToast("❌ Network error.");
      // Revert optimistic update on error
      if (role === "kitchen") {
        setKitchenCode(prevDisplayCode);
        setEditKitchen(prevEditCode);
      } else {
        setWaiterCode(prevDisplayCode);
        setEditWaiter(prevEditCode);
      }
    } finally {
      setIsSaving(null);
    }
  };

  const handleRegenerate = (role: "kitchen" | "waiter") => {
    const prefix = role.toUpperCase();
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let random = "";
    for (let i = 0; i < 6; i++) {
      random += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const newGenerated = `${prefix}-${random}`;
    handleSaveCode(role, newGenerated);
  };

  const handleCopy = (codeText: string) => {
    if (!codeText) return;
    navigator.clipboard.writeText(codeText);
    showToast("📋 Code copied to clipboard!");
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>
          progress_activity
        </span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="mb-xl">
        <h1 className="text-display-sm font-bold text-on-background">Staff Management</h1>
        <p className="text-body-md mt-xs text-on-surface-variant max-w-[700px]">
          Manage your team&apos;s access codes. Waiters and kitchen staff do not need email accounts. 
          Instead, they log in directly using the unique codes configured below.
        </p>
      </div>

      {/* Access Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-xl max-w-[1000px]">
        {/* Kitchen Access Card */}
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant p-xl shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start mb-lg">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                <span className="material-symbols-outlined" style={{ fontSize: "28px" }}>skillet</span>
              </div>
              <span className="flex items-center gap-xs text-xs font-bold text-green-600 bg-green-50 px-sm py-[4px] rounded-full border border-green-100">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Active
              </span>
            </div>

            <h3 className="text-headline-sm font-bold mb-xs">Kitchen Staff</h3>
            <p className="text-sm text-on-surface-variant mb-xl">
              Provides direct read/write access to the Kitchen Order screen (KDS) showing incoming orders.
            </p>

            {/* Code Field */}
            <div className="space-y-sm mb-lg">
              <label className="text-xs font-bold uppercase tracking-wider block text-on-surface-variant">
                Kitchen Access Code
              </label>
              <div className="flex gap-sm">
                <input
                  type="text"
                  value={editKitchen}
                  onChange={(e) => setEditKitchen(e.target.value)}
                  className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-low focus:outline-none focus:border-primary font-mono tracking-wider text-lg"
                  placeholder="e.g. KITCHEN123"
                />
                <button
                  onClick={() => handleCopy(kitchenCode)}
                  disabled={!kitchenCode}
                  className="w-11 h-11 rounded-xl border border-outline-variant hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
                  title="Copy Access Code"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>content_copy</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-sm pt-md border-t border-outline-variant">
            <button
              onClick={() => handleSaveCode("kitchen", editKitchen)}
              disabled={isSaving === "kitchen" || editKitchen.trim() === kitchenCode}
              className="flex-1 py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-xs"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
            >
              {isSaving === "kitchen" ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                  Saving
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Save Code
                </>
              )}
            </button>
            <button
              onClick={() => handleRegenerate("kitchen")}
              disabled={isSaving === "kitchen"}
              className="py-sm px-md rounded-xl font-bold bg-surface-container-high border border-outline-variant hover:bg-surface-container transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-xs text-sm"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Regenerate
            </button>
          </div>
        </div>

        {/* Waiter Access Card */}
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant p-xl shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start mb-lg">
              <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center text-green-600">
                <span className="material-symbols-outlined" style={{ fontSize: "28px" }}>room_service</span>
              </div>
              <span className="flex items-center gap-xs text-xs font-bold text-green-600 bg-green-50 px-sm py-[4px] rounded-full border border-green-100">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Active
              </span>
            </div>

            <h3 className="text-headline-sm font-bold mb-xs">Waiter / POS Staff</h3>
            <p className="text-sm text-on-surface-variant mb-xl">
              Provides access to the POS / Waiter screen to manage tables, place orders, and print receipts.
            </p>

            {/* Code Field */}
            <div className="space-y-sm mb-lg">
              <label className="text-xs font-bold uppercase tracking-wider block text-on-surface-variant">
                Waiter Access Code
              </label>
              <div className="flex gap-sm">
                <input
                  type="text"
                  value={editWaiter}
                  onChange={(e) => setEditWaiter(e.target.value)}
                  className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-low focus:outline-none focus:border-primary font-mono tracking-wider text-lg"
                  placeholder="e.g. WAITER123"
                />
                <button
                  onClick={() => handleCopy(waiterCode)}
                  disabled={!waiterCode}
                  className="w-11 h-11 rounded-xl border border-outline-variant hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
                  title="Copy Access Code"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>content_copy</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-sm pt-md border-t border-outline-variant">
            <button
              onClick={() => handleSaveCode("waiter", editWaiter)}
              disabled={isSaving === "waiter" || editWaiter.trim() === waiterCode}
              className="flex-1 py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-xs"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
            >
              {isSaving === "waiter" ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                  Saving
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Save Code
                </>
              )}
            </button>
            <button
              onClick={() => handleRegenerate("waiter")}
              disabled={isSaving === "waiter"}
              className="py-sm px-md rounded-xl font-bold bg-surface-container-high border border-outline-variant hover:bg-surface-container transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-xs text-sm"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Regenerate
            </button>
          </div>
        </div>
      </div>

      {/* Guide Banner */}
      <div className="mt-xl max-w-[1000px] bg-primary/5 rounded-3xl p-xl border border-primary/20 flex gap-md items-start">
        <span className="material-symbols-outlined text-primary" style={{ fontSize: "28px" }}>info</span>
        <div>
          <h4 className="font-bold text-lg text-primary mb-xs">How do staff members log in?</h4>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Direct your staff to the regular login screen. Instruct them to select the <strong>Staff Code</strong> tab, 
            enter their respective code (e.g., your Kitchen Access Code or Waiter Access Code), and click <strong>Sign In</strong>. 
            They will be logged in immediately and routed to their work views.
          </p>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
