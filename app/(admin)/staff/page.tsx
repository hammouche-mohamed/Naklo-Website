"use client";

import { useState } from "react";

const mockStaff = [
  { id: "EMP-001", name: "Amine K.",    role: "Manager", status: "Active",  pin: "1234", lastActive: "Just now" },
  { id: "EMP-002", name: "Sarah M.",    role: "Waiter",  status: "Active",  pin: "4321", lastActive: "5 mins ago" },
  { id: "EMP-003", name: "Karim D.",    role: "Chef",    status: "Active",  pin: "8888", lastActive: "Just now" },
  { id: "EMP-004", name: "Yasmine B.",  role: "Waiter",  status: "Offline", pin: "5678", lastActive: "Yesterday" },
];

type Staff = typeof mockStaff[0];
const ROLES = ["Manager", "Waiter", "Chef", "Cashier"];

export default function StaffPage() {
  const [search, setSearch] = useState("");
  const [staff, setStaff] = useState(mockStaff);
  const [toast, setToast] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [showPinModal, setShowPinModal] = useState<Staff | null>(null);
  const [newPin, setNewPin] = useState("");
  const [newStaff, setNewStaff] = useState({ name: "", role: "Waiter" });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const filtered = staff.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) || s.role.toLowerCase().includes(search.toLowerCase())
  );

  const handleAddStaff = () => {
    if (!newStaff.name.trim()) return;
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    setStaff((p) => [...p, { id: `EMP-00${p.length + 1}`, name: newStaff.name, role: newStaff.role, status: "Active", pin, lastActive: "Just now" }]);
    showToast(`✅ ${newStaff.name} added to the team!`);
    setShowAddModal(false);
    setNewStaff({ name: "", role: "Waiter" });
  };

  const handleResetPin = () => {
    if (!showPinModal || newPin.length < 4) return;
    setStaff((p) => p.map((s) => s.id === showPinModal.id ? { ...s, pin: newPin } : s));
    showToast(`PIN reset for ${showPinModal.name}`);
    setShowPinModal(null);
    setNewPin("");
  };

  const handleToggleStatus = (id: string) => {
    setStaff((p) => p.map((s) => s.id === id ? { ...s, status: s.status === "Active" ? "Offline" : "Active" } : s));
    setSelectedStaff(null);
    showToast("Staff status updated");
  };

  const handleRemoveStaff = (id: string) => {
    setStaff((p) => p.filter((s) => s.id !== id));
    setSelectedStaff(null);
    showToast("Staff member removed");
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">Staff Management</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">Manage your team&apos;s access, roles, and PIN codes.</p>
        </div>
        <button onClick={() => setShowAddModal(true)}
          className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-sm"
          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>person_add</span>
          Add Staff
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-lg">
        <div className="relative w-[300px]">
          <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
          <input type="text" placeholder="Search by name or role..." value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-[40px] pr-md py-sm rounded-xl bg-surface-container-lowest border border-outline-variant focus:outline-none focus:border-primary transition-colors" />
        </div>
        <div className="text-sm text-on-surface-variant font-bold">
          {filtered.filter((s) => s.status === "Active").length} active / {filtered.length} total
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="grid grid-cols-6 gap-md p-md bg-surface-container font-label-md font-bold text-on-surface-variant uppercase tracking-wider"
          style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div className="col-span-1">Employee</div>
          <div className="col-span-1">Role</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1">Login PIN</div>
          <div className="col-span-1">Last Active</div>
          <div className="col-span-1 text-right">Actions</div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {filtered.map((s, idx) => (
            <div key={s.id}
              className="grid grid-cols-6 gap-md p-md items-center transition-colors hover:bg-surface-container-low"
              style={{ borderBottom: idx < filtered.length - 1 ? "1px solid var(--color-outline-variant)" : "none" }}>
              <div className="col-span-1 flex items-center gap-sm">
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs uppercase">
                  {s.name.substring(0, 2)}
                </div>
                <div>
                  <p className="font-bold">{s.name}</p>
                  <p className="text-xs text-on-surface-variant">{s.id}</p>
                </div>
              </div>
              <div className="col-span-1">
                <span className="px-sm py-[2px] rounded-full text-xs font-bold bg-surface-container-high border border-outline-variant">{s.role}</span>
              </div>
              <div className="col-span-1">
                <span className={`flex items-center gap-xs text-xs font-bold ${s.status === "Active" ? "text-green-600" : "text-on-surface-variant"}`}>
                  <span className={`w-2 h-2 rounded-full ${s.status === "Active" ? "bg-green-500" : "bg-slate-400"}`} />
                  {s.status}
                </span>
              </div>
              <div className="col-span-1 font-price-display font-bold text-on-surface-variant tracking-widest text-lg">****</div>
              <div className="col-span-1 text-sm text-on-surface-variant">{s.lastActive}</div>
              <div className="col-span-1 flex justify-end gap-sm">
                <button title="Reset PIN" onClick={() => { setShowPinModal(s); setNewPin(""); }}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-primary">
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>key</span>
                </button>
                <button title="More Options" onClick={() => setSelectedStaff(s)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-on-surface-variant">
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>more_vert</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Add Staff Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-md rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">Add New Staff</h2>
              <button onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-md">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Full Name</label>
                <input type="text" placeholder="Ahmed Bouazza" value={newStaff.name}
                  onChange={(e) => setNewStaff((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Role</label>
                <select value={newStaff.role} onChange={(e) => setNewStaff((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  {ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
              <p className="text-xs" style={{ color: "var(--color-on-surface-variant)" }}>A random 4-digit PIN will be generated automatically.</p>
              <button onClick={handleAddStaff}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Add to Team
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reset PIN Modal ── */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">Reset PIN</h2>
              <button onClick={() => setShowPinModal(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <p className="text-sm mb-lg" style={{ color: "var(--color-on-surface-variant)" }}>Set a new 4-digit PIN for <strong>{showPinModal.name}</strong>.</p>
            <div className="space-y-md">
              <input type="number" maxLength={4} placeholder="New 4-digit PIN" value={newPin}
                onChange={(e) => setNewPin(e.target.value.slice(0, 4))}
                className="w-full rounded-xl text-sm text-center focus:outline-none tracking-[8px] font-bold font-price-display"
                style={{ padding: "16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)", fontSize: "24px" }} />
              <button onClick={handleResetPin}
                disabled={newPin.length < 4}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Confirm New PIN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Staff Options Modal ── */}
      {selectedStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">{selectedStaff.name}</h2>
              <button onClick={() => setSelectedStaff(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-sm">
              <button onClick={() => handleToggleStatus(selectedStaff.id)}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#0891b2" }}>swap_horiz</span>
                <span className="font-bold">Mark as {selectedStaff.status === "Active" ? "Offline" : "Active"}</span>
              </button>
              <button onClick={() => { setShowPinModal(selectedStaff); setSelectedStaff(null); setNewPin(""); }}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "var(--color-primary)" }}>key</span>
                <span className="font-bold">Reset PIN</span>
              </button>
              <button onClick={() => handleRemoveStaff(selectedStaff.id)}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-red-50 transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "var(--color-error)" }}>person_remove</span>
                <span className="font-bold" style={{ color: "var(--color-error)" }}>Remove from Team</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
