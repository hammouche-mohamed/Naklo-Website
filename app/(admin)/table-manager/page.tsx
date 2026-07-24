"use client";

import { useState, useEffect } from "react";

type TableStatus = "available" | "occupied" | "cleaning" | "reserved";

interface Order {
  id: string;
  status: string;
  total: number;
  createdAt: string;
}

interface Table {
  id: string;
  number: string;
  capacity: number;
  status: TableStatus;
  posX: number;
  posY: number;
  posW: number;
  posH: number;
  orders: Order[];
}

const STATUS_CONFIG = {
  available: {
    bg: "rgba(22,163,74,0.08)",
    border: "#16a34a",
    text: "#15803d",
    badge: "rgba(22,163,74,0.12)",
    label: "Available",
    icon: "check_circle",
  },
  occupied: {
    bg: "rgba(254,165,32,0.12)",
    border: "#fea520",
    text: "#9e3d00",
    badge: "rgba(254,165,32,0.15)",
    label: "Occupied",
    icon: "person",
  },
  cleaning: {
    bg: "rgba(59,130,246,0.08)",
    border: "#3b82f6",
    text: "#1d4ed8",
    badge: "rgba(59,130,246,0.12)",
    label: "Cleaning",
    icon: "cleaning_services",
  },
  reserved: {
    bg: "rgba(124,58,237,0.08)",
    border: "#7c3aed",
    text: "#5b21b6",
    badge: "rgba(124,58,237,0.12)",
    label: "Reserved",
    icon: "event_seat",
  },
};

export default function TableManagerPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [showQRs, setShowQRs] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [maxTables, setMaxTables] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | TableStatus>("all");
  const [qrBaseUrl, setQrBaseUrl] = useState<string | null>(null);
  const [restaurantSlug, setRestaurantSlug] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [number, setNumber] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [editingStatus, setEditingStatus] = useState<TableStatus>("available");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [tableToDelete, setTableToDelete] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTables = async () => {
    try {
      const res = await fetch("/api/admin/tables");
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
        setMaxTables(data.maxTables || null);
        setQrBaseUrl(data.qrBaseUrl || null);
        setRestaurantSlug(data.restaurantSlug || null);
      }
    } catch {}
    setIsLoading(false);
  };

  useEffect(() => {
    fetchTables();
    const interval = setInterval(fetchTables, 10000);
    return () => clearInterval(interval);
  }, []);

  const openAddModal = () => {
    if (maxTables && tables.length >= maxTables) {
      showToast(`You've reached your table limit (${maxTables} tables)`);
      return;
    }
    setEditingTable(null);
    setNumber("");
    setCapacity(4);
    setEditingStatus("available");
    setModalOpen(true);
  };

  const openEditModal = (table: Table) => {
    setEditingTable(table);
    setNumber(table.number);
    setCapacity(table.capacity);
    setEditingStatus(table.status);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!number.trim()) return;
    setIsSubmitting(true);

    try {
      if (editingTable) {
        const res = await fetch(`/api/admin/tables/${editingTable.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            number,
            capacity,
            status: editingStatus,
            posX: editingTable.posX,
            posY: editingTable.posY,
            posW: editingTable.posW,
            posH: editingTable.posH,
          }),
        });
        if (res.ok) {
          showToast("Table updated successfully!");
          setModalOpen(false);
          fetchTables();
        } else {
          showToast("Failed to update table");
        }
      } else {
        const res = await fetch("/api/admin/tables", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ number, capacity }),
        });
        if (res.ok) {
          showToast("Table created successfully!");
          setModalOpen(false);
          fetchTables();
        } else {
          showToast("Failed to create table");
        }
      }
    } catch {
      showToast("Network error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setTableToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!tableToDelete) return;
    setDeleteConfirmOpen(false);
    try {
      const res = await fetch(`/api/admin/tables/${tableToDelete}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Table deleted successfully!");
        setModalOpen(false);
        fetchTables();
      } else {
        showToast("Failed to delete table");
      }
    } catch {
      showToast("Network error");
    } finally {
      setTableToDelete(null);
    }
  };

  const filteredTables = filter === "all" ? tables : tables.filter((t) => t.status === filter);

  const counts = {
    all: tables.length,
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    cleaning: tables.filter((t) => t.status === "cleaning").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">

      {/* ── Header ── */}
      <div className="flex flex-wrap justify-between items-start gap-md mb-xl">
        <div>
          <h1 className="text-display-sm font-bold" style={{ color: "var(--color-on-background)" }}>
            Table Manager
          </h1>
          <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
            Manage your tables, track status and orders.
          </p>
        </div>

        <div className="flex items-center gap-md flex-wrap">
          <button
            onClick={() => setShowQRs(!showQRs)}
            className="px-md py-sm rounded-xl font-bold flex items-center gap-xs transition-all hover:bg-surface-container-high"
            style={{ border: "1px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>qr_code_2</span>
            {showQRs ? "Back to Tables" : "QR Codes"}
          </button>

          <button
            onClick={openAddModal}
            disabled={maxTables !== null && tables.length >= maxTables}
            className="px-lg py-sm rounded-xl font-bold transition-all text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-xs"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
            Add Table
          </button>

          {maxTables && (
            <div
              className="px-md py-sm rounded-xl text-sm font-semibold"
              style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface)" }}
            >
              {tables.length} / {maxTables}
            </div>
          )}
        </div>
      </div>

      {/* ── QR Code View ── */}
      {showQRs ? (
        <div className="flex-1 rounded-3xl overflow-auto bg-surface-container-lowest border border-outline-variant p-xl">
          <div className="flex justify-between items-center mb-lg print:hidden">
            <h2 className="text-xl font-bold text-on-surface">Printable QR Codes</h2>
            <button
              onClick={() => window.print()}
              className="px-md py-sm rounded-lg text-white font-bold flex items-center gap-2"
              style={{ background: "var(--color-primary)" }}
            >
              <span className="material-symbols-outlined text-sm">print</span> Print All
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-xl">
            {/* Takeaway QR Card */}
            <div className="flex flex-col items-center justify-center p-lg border-2 border-dashed border-primary rounded-2xl bg-primary/5">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                  qrBaseUrl 
                    ? `${qrBaseUrl}/takeaway` 
                    : `${typeof window !== "undefined" ? window.location.origin : "https://naklo.com"}/scan/takeaway${restaurantSlug ? `?r=${restaurantSlug}` : ""}`
                )}`}
                alt="Takeaway QR Code"
                className="w-32 h-32 mb-md"
              />
              <span className="font-bold text-lg text-primary">Takeaway / Delivery</span>
              <span className="text-xs text-on-surface-variant mt-xs">Online & Wall Orders</span>
              <span className="text-[10px] text-on-surface-variant/70 mt-1 font-mono">
                {qrBaseUrl ? `.../${qrBaseUrl.split("/").pop()}/takeaway` : `.../scan/takeaway${restaurantSlug ? `?r=${restaurantSlug}` : ""}`}
              </span>
            </div>

            {/* Table QR Cards */}
            {tables.map((table) => {
              const fullLink = qrBaseUrl ? `${qrBaseUrl}/${table.id}` : `${typeof window !== "undefined" ? window.location.origin : ""}/scan/${table.id}`;
              const shortLinkDisplay = qrBaseUrl 
                ? `.../${qrBaseUrl.split("/").pop()}/${table.id}` 
                : `.../scan/${table.id.slice(-6)}`;
              return (
                <div
                  key={table.id}
                  className="flex flex-col items-center justify-center p-lg border-2 border-dashed border-outline-variant rounded-2xl"
                >
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(fullLink)}`}
                    alt={`QR Table ${table.number}`}
                    className="w-32 h-32 mb-md"
                  />
                  <span className="font-bold text-lg text-on-surface">Table {table.number}</span>
                  <span className="text-xs text-on-surface-variant mt-xs">{table.capacity} seats</span>
                  <span className="text-[10px] text-on-surface-variant/70 mt-1 font-mono">{shortLinkDisplay}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* ── Status Filter Tabs ── */}
          <div className="flex gap-sm mb-lg flex-wrap">
            {(["all", "available", "occupied", "reserved", "cleaning"] as const).map((f) => {
              const cfg = f !== "all" ? STATUS_CONFIG[f] : null;
              const isActive = filter === f;
              return (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className="flex items-center gap-xs px-md py-sm rounded-full font-bold text-sm transition-all cursor-pointer"
                  style={{
                    backgroundColor: isActive
                      ? "var(--color-primary)"
                      : "var(--color-surface-container)",
                    color: isActive
                      ? "#fff"
                      : "var(--color-on-surface-variant)",
                    border: "1.5px solid transparent",
                  }}
                >
                  {cfg && !isActive && (
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: cfg.border }}
                    />
                  )}
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                  <span
                    className="ml-xs px-xs rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: isActive ? "rgba(255,255,255,0.25)" : "var(--color-outline-variant)",
                      color: isActive ? "#fff" : "var(--color-on-surface-variant)",
                    }}
                  >
                    {counts[f]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Table Cards Grid ── */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {filteredTables.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-on-surface-variant py-2xl">
                <span className="material-symbols-outlined mb-md" style={{ fontSize: "56px", opacity: 0.3 }}>
                  table_restaurant
                </span>
                <p className="font-bold text-lg">No tables found</p>
                <p className="text-sm mt-xs opacity-70">
                  {filter === "all"
                    ? <>Click &ldquo;Add Table&rdquo; to create your first table.</>
                    : <>No {filter} tables right now.</>}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-md pb-md">
                {filteredTables.map((table) => {
                  const cfg = STATUS_CONFIG[table.status];
                  const tableOrders = table.orders || [];
                  const billSum = tableOrders.reduce((sum, o) => sum + o.total, 0);
                  let timeText = "";
                  if (tableOrders.length > 0) {
                    const oldest = new Date(tableOrders[tableOrders.length - 1].createdAt).getTime();
                    const mins = Math.round((Date.now() - oldest) / 60000);
                    timeText = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
                  }

                  return (
                    <div
                      key={table.id}
                      onClick={() => openEditModal(table)}
                      className="rounded-2xl p-md cursor-pointer relative group"
                      style={{
                        backgroundColor: cfg.bg,
                        border: `2px solid ${cfg.border}`,
                        minHeight: "140px",
                      }}
                    >
                      {/* Table Number */}
                      <div className="flex justify-between items-start mb-sm">
                        <span
                          className="font-bold text-2xl leading-none"
                          style={{ color: cfg.text }}
                        >
                          {table.number}
                        </span>
                        <div
                          className="flex items-center gap-xs px-xs py-[2px] rounded-full text-xs font-bold"
                          style={{ backgroundColor: cfg.badge, color: cfg.text }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>
                            {cfg.icon}
                          </span>
                        </div>
                      </div>

                      {/* Capacity */}
                      <div className="flex items-center gap-xs mt-auto" style={{ color: cfg.text, opacity: 0.7 }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>person</span>
                        <span className="text-sm font-bold">{table.capacity}</span>
                      </div>

                      {/* Occupied info */}
                      {table.status === "occupied" && tableOrders.length > 0 && (
                        <div className="mt-sm pt-sm border-t" style={{ borderColor: `${cfg.border}40` }}>
                          <p className="text-xs font-bold" style={{ color: cfg.text }}>{timeText}</p>
                          <p className="text-xs font-bold mt-[2px] truncate" style={{ color: cfg.text }}>
                            {billSum.toLocaleString()} DZD
                          </p>
                        </div>
                      )}

                      {/* Cleaning pulse icon */}
                      {table.status === "cleaning" && (
                        <div className="flex justify-end mt-sm">
                          <span
                            className="material-symbols-outlined animate-pulse"
                            style={{ fontSize: "22px", color: cfg.border, opacity: 0.6 }}
                          >
                            cleaning_services
                          </span>
                        </div>
                      )}

                      {/* Hover edit icon */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        <span
                          className="w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-md"
                          style={{ color: cfg.text }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>edit</span>
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Add new table shortcut card */}
                {filter === "all" && (maxTables === null || tables.length < maxTables) && (
                  <button
                    onClick={openAddModal}
                    className="rounded-2xl p-md flex flex-col items-center justify-center gap-sm text-on-surface-variant hover:bg-surface-container transition-all border-2 border-dashed border-outline-variant hover:border-primary hover:text-primary"
                    style={{ minHeight: "140px" }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "28px" }}>add_circle</span>
                    <span className="text-xs font-bold">New Table</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Add / Edit Modal ── */}
      {modalOpen && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <form
            onSubmit={handleSubmit}
            className="bg-background w-[420px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative animate-fade-up"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-xl">
              <div className="flex items-center gap-md">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: "var(--color-primary-container)", color: "var(--color-primary)" }}
                >
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1", fontSize: "20px" }}>
                    table_restaurant
                  </span>
                </div>
                <h2 className="font-bold text-xl text-on-surface">
                  {editingTable ? `Edit Table ${editingTable.number}` : "Add New Table"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container transition-colors text-on-surface-variant"
              >
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <div className="space-y-lg mb-xl">
              {/* Table Number */}
              <div>
                <label className="block text-sm font-semibold text-on-surface-variant mb-sm uppercase tracking-widest text-xs">
                  Table Number / Name
                </label>
                <input
                  required
                  type="text"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="w-full px-md py-md rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-on-surface font-bold text-lg"
                  placeholder="e.g. 01, VIP, Terrace A"
                  autoFocus
                />
              </div>

              {/* Capacity */}
              <div>
                <label className="block text-sm font-semibold text-on-surface-variant mb-sm uppercase tracking-widest text-xs">
                  Seating Capacity
                </label>
                <div className="flex items-center gap-md">
                  <button
                    type="button"
                    onClick={() => setCapacity((v) => Math.max(1, v - 1))}
                    className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xl text-white transition-opacity hover:opacity-80"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                  >
                    −
                  </button>
                  <div
                    className="flex-1 text-center font-bold text-2xl py-sm rounded-xl"
                    style={{ backgroundColor: "var(--color-surface-container-low)", color: "var(--color-on-surface)" }}
                  >
                    {capacity}
                    <span className="text-sm font-normal ml-xs text-on-surface-variant">
                      {capacity === 1 ? "person" : "people"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCapacity((v) => v + 1)}
                    className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xl text-white transition-opacity hover:opacity-80"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                  >
                    +
                  </button>
                </div>
                {/* Quick presets */}
                <div className="flex gap-sm mt-sm">
                  {[2, 4, 6, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCapacity(n)}
                      className="flex-1 py-xs rounded-lg text-sm font-bold transition-colors"
                      style={{
                        backgroundColor: capacity === n ? "var(--color-primary-container)" : "var(--color-surface-container)",
                        color: capacity === n ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status — only shown when editing */}
              {editingTable && (
                <div>
                  <label className="block text-sm font-semibold text-on-surface-variant mb-sm uppercase tracking-widest text-xs">
                    Table Status
                  </label>
                  <div className="grid grid-cols-2 gap-sm">
                    {(["available", "reserved", "occupied", "cleaning"] as TableStatus[]).map((s) => {
                      const cfg = STATUS_CONFIG[s];
                      const isSelected = editingStatus === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setEditingStatus(s)}
                          className="flex items-center gap-sm px-md py-sm rounded-xl font-bold text-sm transition-all border-2"
                          style={{
                            backgroundColor: isSelected ? cfg.bg : "var(--color-surface-container)",
                            borderColor: isSelected ? cfg.border : "var(--color-outline-variant)",
                            color: isSelected ? cfg.text : "var(--color-on-surface-variant)",
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "16px", color: isSelected ? cfg.border : "var(--color-on-surface-variant)" }}>
                            {cfg.icon}
                          </span>
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-md">
              {editingTable && (
                <button
                  type="button"
                  onClick={() => handleDeleteClick(editingTable.id)}
                  className="px-lg py-md rounded-2xl border border-error text-error hover:bg-error/10 font-bold transition-colors"
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
              >
                {isSubmitting ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div
            className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
          >
            {toast}
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 w-full h-full z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[440px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative animate-fade-up">
            <div className="flex items-center gap-md mb-md">
              <div className="w-10 h-10 rounded-full bg-error/10 flex items-center justify-center text-error">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
              </div>
              <h3 className="font-bold text-xl text-on-surface">Delete Table</h3>
            </div>
            <p className="text-body-md text-on-surface-variant mb-xl leading-relaxed">
              Are you sure you want to delete this table? This action cannot be undone.
            </p>
            <div className="flex gap-md">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-md rounded-2xl bg-error text-white font-bold transition-opacity hover:opacity-90"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
