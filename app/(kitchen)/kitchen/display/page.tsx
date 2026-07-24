"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/shared/ThemeToggle";
import InventoryManager from "@/components/InventoryManager";
import { playAlert, unlockAudio } from "@/lib/sounds";

/* ─── Types ─────────────────────────────────────────────── */
type OrderStatus = "new" | "preparing" | "ready" | "delayed" | "completed" | "cancelled";
type FilterTab = "all" | OrderStatus;

interface OrderItem {
  qty: number;
  name: string;
  notes?: string;
}

interface Order {
  id: string;
  tableId: string | null;
  table?: { number: string };
  status: OrderStatus;
  items: OrderItem[];
  createdAt: string;
}

interface MenuItem {
  id: string;
  name: string;
  available: boolean;
  stock: number | null;
  price?: number;
  description?: string | null;
  image?: string | null;
  ingredients?: string | null;
  sizes?: string | null;
}

interface Category {
  id: string;
  name: string;
  items: MenuItem[];
}

interface InventoryItem {
  id: string;
  name: string;
  unit?: string | null;
  stock: number | null;
}

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: string;
  icon: string;
  color: string;
  read: boolean;
  createdAt: string;
}

/* ─── Status config ──────────────────────────────────────── */
const statusConfig: Record<OrderStatus, {
  cardClass: string;
  badgeBg: string;
  badgeColor: string;
  elapsedColor: string;
  elapsedIcon: string;
  accentColor: string;
  statusLabel: string;
  nextAction: { label: string; action: "prepare" | "ready" | "bump" | "recall" } | null;
}> = {
  new: {
    cardClass: "order-new",
    badgeBg: "#fea520",
    badgeColor: "#694000",
    elapsedColor: "#fea520",
    elapsedIcon: "timer",
    accentColor: "#fea520",
    statusLabel: "New",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  preparing: {
    cardClass: "order-preparing",
    badgeBg: "#9e3d00",
    badgeColor: "#ffffff",
    elapsedColor: "#ffb595",
    elapsedIcon: "timer",
    accentColor: "#ffb595",
    statusLabel: "Preparing",
    nextAction: { label: "MARK READY", action: "ready" },
  },
  ready: {
    cardClass: "order-ready",
    badgeBg: "#16a34a",
    badgeColor: "#ffffff",
    elapsedColor: "#4ade80",
    elapsedIcon: "check_circle",
    accentColor: "#4ade80",
    statusLabel: "Ready",
    nextAction: { label: "SERVED ✓", action: "bump" },
  },
  delayed: {
    cardClass: "order-delayed",
    badgeBg: "#ba1a1a",
    badgeColor: "#ffffff",
    elapsedColor: "#f87171",
    elapsedIcon: "priority_high",
    accentColor: "#f87171",
    statusLabel: "Delayed",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  completed: {
    cardClass: "order-completed",
    badgeBg: "#334155",
    badgeColor: "#cbd5e1",
    elapsedColor: "#94a3b8",
    elapsedIcon: "done_all",
    accentColor: "#94a3b8",
    statusLabel: "Completed",
    nextAction: { label: "UNDO / RECALL", action: "recall" },
  },
  cancelled: {
    cardClass: "order-cancelled",
    badgeBg: "#dc2626",
    badgeColor: "#ffffff",
    elapsedColor: "#f87171",
    elapsedIcon: "cancel",
    accentColor: "#f87171",
    statusLabel: "Cancelled",
    nextAction: null,
  },
};

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "delayed", label: "Delayed" },
  { id: "completed", label: "Completed" },
];

/* ─── Component ──────────────────────────────────────────── */
export default function KitchenDisplayPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [clock, setClock] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());
  const [stockPanelOpen, setStockPanelOpen] = useState(false);
  const [menuCategories, setMenuCategories] = useState<Category[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [orderSearchInput, setOrderSearchInput] = useState("");
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [actionToast, setActionToast] = useState<string | null>(null);
  const actionToastTimeoutRef = useRef<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [notifMessage, setNotifMessage] = useState("");
  const [notifTargets, setNotifTargets] = useState<"WAITER" | "OWNER" | "BOTH">("WAITER");
  const [notifSending, setNotifSending] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.35);
  const [isFirstNotifFetch, setIsFirstNotifFetch] = useState(true);

  const showActionToast = (message: string, duration = 2500) => {
    if (actionToastTimeoutRef.current) {
      window.clearTimeout(actionToastTimeoutRef.current);
    }
    setActionToast(message);
    actionToastTimeoutRef.current = window.setTimeout(() => {
      setActionToast(null);
      actionToastTimeoutRef.current = null;
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (actionToastTimeoutRef.current) {
        window.clearTimeout(actionToastTimeoutRef.current);
      }
    };
  }, []);


  const notifTargetLabels: Record<"WAITER" | "OWNER" | "BOTH", string> = {
    WAITER: "Waiter",
    OWNER: "Owner",
    BOTH: "All",
  };

  const prevOrderStates = useRef<Record<string, string>>({});
  const seenNotifIdsRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (orders.length === 0) {
      prevOrderStates.current = {};
      return;
    }

    let hasNew = false;
    let hasCancel = false;

    const newStates: Record<string, string> = {};
    orders.forEach((o) => {
      newStates[o.id] = o.status;

      const prevStatus = prevOrderStates.current[o.id];
      if (prevStatus === undefined) {
        if (o.status === "new") {
          hasNew = true;
        }
      } else if (prevStatus !== o.status) {
        if (o.status === "new") {
          hasNew = true;
        } else if (o.status === "cancelled" && prevStatus !== "cancelled") {
          hasCancel = true;
        }
      }
    });

    const runSound = async () => {
      await unlockAudio();
      if (hasNew) {
        await playAlert("new_order", volume);
      } else if (hasCancel) {
        await playAlert("cancel", volume);
      }
    };

    const isFirstLoad = Object.keys(prevOrderStates.current).length === 0;
    if (!isFirstLoad && soundEnabled) {
      runSound().catch((e) => console.error("Sound play failed", e));
    }

    prevOrderStates.current = newStates;
  }, [orders, soundEnabled]);

  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/kitchen/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/admin/notifications?role=KITCHEN", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) {
        return;
      }

      const data = await res.json();
      const notifications = data.notifications || [];
      setNotifications(notifications);
      const newNotifications = notifications.filter((n: any) => !seenNotifIdsRef.current[n.id]);
      newNotifications.forEach((n: any) => {
        seenNotifIdsRef.current[n.id] = true;
      });

      if (newNotifications.length > 0) {
        const latest = newNotifications[0];
        showActionToast(`${latest.title}: ${latest.description}`, latest.type === "staff_login" ? 1800 : 2200);

        if (soundEnabled) {
          await unlockAudio();
          await playAlert("ping", volume);
        }
      }

      if (isFirstNotifFetch) {
        setIsFirstNotifFetch(false);
      }
    } catch (e) {
      console.error("Failed to load notifications", e);
    }
  };

  const handleMarkRead = async (id?: string) => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { markAll: true }),
      });

      if (res.ok) {
        if (id) {
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        } else {
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }
      }
    } catch (e) {
      console.error("Failed to mark notifications read", e);
    }
  };

  const handleDeleteAll = async () => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "DELETE",
      });
      if (res.ok) {
        setNotifications([]);
      }
    } catch (e) {
      console.error("Failed to clear notifications", e);
    }
  };

  const toggleSound = async () => {
    const newSoundEnabled = !soundEnabled;
    
    // Update state immediately for UI responsiveness
    setSoundEnabled(newSoundEnabled);
    console.log("Toggling sound from", soundEnabled, "to", newSoundEnabled);
    
    // Play a ping sound when turning sound ON (to confirm it works)
    if (newSoundEnabled) {
      await unlockAudio();
      await playAlert("ping", volume);
    }
    
    try {
      await fetch("/api/admin/settings", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifSoundAlerts: newSoundEnabled }),
      });
    } catch (e) {
      console.error("Failed to toggle sound", e);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      console.error("Logout failed", error);
    } finally {
      router.push("/login");
    }
  };

  const fetchMenuItems = async () => {
    try {
      const res = await fetch("/api/admin/menu", { cache: "no-store" });
      if (!res.ok) {
        return;
      }

      const data = await res.json();
      const categories = data.categories || [];
      setMenuCategories(categories);
    } catch (e) {
      console.error("Failed to load menu items", e);
    }
  };

  const fetchInventoryItems = async () => {
    try {
      const res = await fetch("/api/admin/inventory", { cache: "no-store" });
      if (!res.ok) {
        return;
      }

      const data = await res.json();
      setInventoryItems(data.items || []);
    } catch (e) {
      console.error("Failed to load inventory items", e);
    }
  };

  const router = useRouter();

  const handleOrderSearch = () => {
    setOrderSearchQuery(orderSearchInput.trim());
  };

  const handleClearOrderSearch = () => {
    setOrderSearchInput("");
    setOrderSearchQuery("");
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings", { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        setSoundEnabled(data.restaurant?.settings?.notifSoundAlerts ?? true);
      } catch (e) {
        console.error(e);
      }
    };

    const unlockOnInteraction = () => {
      unlockAudio();
    };
    window.addEventListener("pointerdown", unlockOnInteraction, { once: true });
    window.addEventListener("mousedown", unlockOnInteraction, { once: true });
    window.addEventListener("keydown", unlockOnInteraction, { once: true });
    window.addEventListener("touchstart", unlockOnInteraction, { once: true });

    fetchSettings();
    fetchOrders();
    fetchMenuItems();
    fetchInventoryItems();
    fetchNotifications();
    const interval = setInterval(() => {
      fetchOrders();
      fetchNotifications();
    }, 5000); // poll every 5s
    return () => {
      clearInterval(interval);
      window.removeEventListener("pointerdown", unlockOnInteraction);
      window.removeEventListener("mousedown", unlockOnInteraction);
      window.removeEventListener("keydown", unlockOnInteraction);
      window.removeEventListener("touchstart", unlockOnInteraction);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setClock(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setNow(d);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (orderId: string, action: "prepare" | "ready" | "bump" | "recall") => {
    let newStatus: OrderStatus = "new";
    if (action === "prepare") newStatus = "preparing";
    if (action === "ready") newStatus = "ready";
    if (action === "bump") newStatus = "completed";
    if (action === "recall") newStatus = "ready";

    // Optimistic update
    setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newStatus } : o));

    try {
      await fetch(`/api/kitchen/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch (e) {
      console.error("Failed to update status", e);
      // Revert on error
      fetchOrders();
    }
  };

  const handleCancel = async (orderId: string) => {
    if (!window.confirm("Cancel this order? This action cannot be undone.")) {
      return;
    }

    setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: "cancelled" } : o));

    try {
      const res = await fetch(`/api/kitchen/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });

      if (!res.ok) {
        throw new Error("Failed to cancel order");
      }
    } catch (e) {
      console.error("Failed to cancel order", e);
      fetchOrders();
    }
  };

  const handleCallWaiter = async (tableNumber: string | null) => {
    if (!tableNumber) {
      showActionToast("No table number available to call waiter.", 2200);
      return;
    }

    try {
      const res = await fetch("/api/kitchen/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "waiter",
          tableNumber,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to call waiter");
      }

      showActionToast(`Waiter called for table ${tableNumber}`, 2200);
    } catch (e) {
      console.error("Waiter call failed", e);
      showActionToast("Error calling waiter.", 2200);
    }
  };

  const handleSendNotification = async () => {
    if (!notifMessage.trim()) {
      showActionToast("Enter a message before sending.", 2200);
      return;
    }

    setNotifSending(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: notifMessage.trim(), targets: [notifTargets] }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error || "Failed to send notification");
      }

      setNotifModalOpen(false);
      setNotifMessage("");
      showActionToast(`Notification sent to ${notifTargetLabels[notifTargets]}`, 2200);
    } catch (e) {
      console.error("Send notification failed", e);
      showActionToast("Failed to send notification.", 2200);
    } finally {
      setNotifSending(false);
    }
  };

  const orderSearchNormalized = orderSearchQuery.trim().toLowerCase();
  const filteredOrders = (filter === "all" ? orders.filter(o => o.status !== "completed") : orders.filter((o) => o.status === filter)).filter((order) => {
    if (!orderSearchNormalized) return true;
    return (
      order.id.toLowerCase().includes(orderSearchNormalized) ||
      order.table?.number?.toLowerCase().includes(orderSearchNormalized) ||
      order.items.some((item) => item.name.toLowerCase().includes(orderSearchNormalized))
    );
  });
  const countByStatus = (s: OrderStatus) => orders.filter((o) => o.status === s).length;

  const getElapsedStr = (createdAtStr: string) => {
    const created = new Date(createdAtStr);
    const diffMins = Math.floor((now.getTime() - created.getTime()) / 60000);
    return diffMins < 1 ? "< 1 min" : `${diffMins} min`;
  };

  const stockLookup = menuCategories.flatMap((c) => c.items).reduce<Record<string, number | null>>((acc, item) => {
    acc[item.name.toLowerCase()] = item.stock;
    return acc;
  }, {});

  const getStockText = (name: string) => {
    const stock = stockLookup[name.toLowerCase()];
    return stock === null ? "Unlimited" : typeof stock === "number" ? `${stock} left` : "Unknown";
  };

  if (loading) {
    return <div className="min-h-screen bg-[#091d2e] flex items-center justify-center font-display-lg text-[#ffb595] text-xl">Loading Orders...</div>;
  }

  return (
    <div className="font-body-md overflow-hidden h-screen flex flex-col bg-background text-on-surface">
      {/* ── Header ── */}
      <header
        className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-lg shadow-lg"
        style={{ backgroundColor: "var(--color-surface-container)", height: "72px", borderBottom: "1px solid var(--color-outline-variant)" }}
      >
        <div className="flex items-center gap-lg">
          {/* Brand */}
          <div className="flex flex-col">
            <div className="flex items-center gap-sm">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #9e3d00, #c64f00)" }}>
                <span className="material-symbols-outlined text-white" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
              </div>
              <h1 className="font-display-lg font-bold" style={{ color: "#ffb595", fontSize: "22px" }}>
                Kitchen Display
              </h1>
            </div>
          </div>

          {/* Clock */}
          <div
            className="px-md py-xs rounded-xl font-price-display"
            style={{ backgroundColor: "rgba(255,181,149,0.1)", color: "#ffb595", fontSize: "22px", letterSpacing: "0.05em", fontFamily: "var(--font-geist), monospace" }}
          >
            {clock || "--:--"}
          </div>
        </div>

        <div className="flex items-center gap-lg">
          <div className="flex items-center gap-sm">
            <button
              onClick={() => setStockPanelOpen(true)}
              className="px-md py-sm rounded-full border border-outline-variant text-sm font-bold transition-colors hover:bg-surface-container"
              style={{ color: "#ffb595" }}
            >
              Stock
            </button>
            <button
              onClick={() => router.push("/kitchen/menu")}
              className="px-md py-sm rounded-full border border-outline-variant text-sm font-bold transition-colors hover:bg-surface-container"
              style={{ color: "#94a3b8" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                menu_book
              </span>
              <span className="ml-2">Menu</span>
            </button>
            <button
              onClick={() => setNotifPanelOpen(true)}
              className="relative px-md py-sm rounded-full border border-outline-variant text-sm font-bold transition-colors hover:bg-surface-container"
              style={{ color: "#94a3b8" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                notifications
              </span>
              <span className="ml-2">Alerts</span>
              {notifications.filter((n) => !n.read).length > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-[6px] text-[10px] font-bold text-white">
                  {notifications.filter((n) => !n.read).length > 9 ? "9+" : notifications.filter((n) => !n.read).length}
                </span>
              )}
            </button>
            <button
              onClick={() => setNotifModalOpen(true)}
              className="px-md py-sm rounded-full border border-outline-variant text-sm font-bold transition-colors hover:bg-surface-container"
              style={{ color: "#94a3b8" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                notifications_active
              </span>
              <span className="ml-2">Send Alert</span>
            </button>
            <button
              onClick={handleLogout}
              className="px-md py-sm rounded-full border border-outline-variant text-sm font-bold transition-colors hover:bg-surface-container"
              style={{ color: "#ff6b6b" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                logout
              </span>
              <span className="ml-2">Logout</span>
            </button>
            <ThemeToggle />
            <div className="hidden md:flex items-center gap-sm">
              {(["new", "preparing", "ready", "delayed"] as OrderStatus[]).map((s) => {
                const cfg = statusConfig[s];
                const count = countByStatus(s);
                if (count === 0) return null;
                return (
                  <div key={s} className="flex items-center gap-xs px-sm py-xs rounded-lg"
                    style={{ backgroundColor: `${cfg.badgeBg}20` }}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.badgeBg }} />
                    <span className="font-label-md font-bold" style={{ color: cfg.badgeBg, fontSize: "12px" }}>
                      {count} {s}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Total active */}
          <div className="flex flex-col items-end">
            <span className="font-label-md uppercase tracking-widest text-slate-900 dark:text-[#ffb595]" style={{ fontSize: "10px" }}>
              Active Orders
            </span>
            <span className="font-headline-md font-bold text-black dark:text-[#fea520]" style={{ fontSize: "28px", fontFamily: "var(--font-be-vietnam), sans-serif" }}>
              {orders.filter(o => o.status !== "completed").length}
            </span>
          </div>
        </div>
      </header>

      {/* ── Filter Bar ── */}
      <div
        className="fixed z-40 flex flex-wrap items-center gap-xs px-lg"
        style={{
          top: "72px",
          left: 0,
          right: 0,
          minHeight: "52px",
          backgroundColor: "#152636",
          borderBottom: "1px solid rgba(140,113,102,0.1)",
        }}
      >
        <div className="flex flex-wrap items-center gap-xs">
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id;
            const count = tab.id === "all" ? orders.filter(o => o.status !== "completed").length : countByStatus(tab.id as OrderStatus);
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className="flex items-center gap-xs px-md py-xs rounded-full font-label-md font-bold whitespace-nowrap transition-all flex-shrink-0"
                style={isActive ? {
                  backgroundColor: "#9e3d00",
                  color: "white",
                  fontSize: "13px",
                } : {
                  backgroundColor: "rgba(255,181,149,0.08)",
                  color: "rgba(237,244,255,0.55)",
                  fontSize: "13px",
                }}
              >
                {tab.label}
                {count > 0 && (
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center font-bold"
                    style={{
                      backgroundColor: isActive ? "rgba(255,255,255,0.2)" : "rgba(255,181,149,0.15)",
                      fontSize: "10px",
                      color: isActive ? "white" : "#ffb595",
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-xs mt-2 sm:mt-0">
          <input
            value={orderSearchInput}
            onChange={(e) => setOrderSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleOrderSearch();
            }}
            placeholder="Search orders..."
            className="min-w-[180px] rounded-2xl border border-outline-variant bg-surface-container px-md py-sm text-sm text-on-surface focus:border-primary focus:outline-none"
          />
          <button
            onClick={handleOrderSearch}
            className="px-md py-sm rounded-2xl bg-primary text-on-primary font-bold transition-colors hover:bg-primary-hover"
            type="button"
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
              search
            </span>
          </button>
          {orderSearchQuery && (
            <button
              onClick={handleClearOrderSearch}
              className="px-md py-sm rounded-2xl border border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors"
              type="button"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Order Grid ── */}
      <main
        className="flex-1 overflow-y-auto custom-scrollbar"
        style={{ paddingTop: "124px", paddingBottom: "56px", paddingLeft: "24px", paddingRight: "24px" }}
      >
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[300px] gap-md rounded-[28px] border border-white/10 bg-surface-container/70 p-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.18)]">
            <div className="flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg">
              <span className="material-symbols-outlined" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>
                check_circle
              </span>
            </div>
            <h2 className="mt-6 font-display-lg font-bold" style={{ color: "var(--color-on-surface-variant)", fontSize: "24px" }}>
              {filter === "all" ? "No active orders" : `No ${filter} orders`}
            </h2>
            
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-lg">
            {filteredOrders.map((order, idx) => {
              const cfg = statusConfig[order.status];
              const timeStr = new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              return (
                <div
                  key={order.id}
                  className={`rounded-2xl flex flex-col transition-all hover:scale-[1.01] animate-slide-in ${cfg.cardClass}`}
                  style={{
                    backgroundColor: "#1a2f42",
                    minHeight: "380px",
                  }}
                >
                  {/* Card Header */}
                  <div className="flex justify-between items-start p-lg pb-md">
                    <div>
                      <span className="font-label-md uppercase tracking-widest"
                        style={{ color: "rgba(237,244,255,0.4)", fontSize: "10px" }}>
                        Table
                      </span>
                      <h2
                        className="font-display-lg leading-none mt-xs"
                        style={{ fontSize: "52px", color: "#ffb595", fontFamily: "var(--font-be-vietnam), sans-serif", fontWeight: 800 }}
                      >
                        {order.table?.number || "TA"}
                      </h2>
                    </div>
                    <div className="text-right">
                      <span
                        className="inline-block px-sm py-xs rounded-full text-xs font-bold uppercase mb-xs"
                        style={{ backgroundColor: cfg.badgeBg, color: cfg.badgeColor, letterSpacing: "0.05em" }}
                      >
                        {cfg.statusLabel}
                      </span>
                      <p className="font-label-md" style={{ color: "rgba(237,244,255,0.4)", fontSize: "11px" }}>
                        #{order.id.slice(-4)}
                      </p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="mx-lg" style={{ height: "1px", backgroundColor: "rgba(140,113,102,0.2)" }} />

                  {/* Items */}
                  <div className="flex-1 p-lg space-y-sm overflow-y-auto custom-scrollbar">
                    {order.items.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-md pb-sm"
                        style={{ borderBottom: i < order.items.length - 1 ? "1px solid rgba(140,113,102,0.15)" : "none" }}
                      >
                        <span
                          className="font-price-display flex-shrink-0 w-8 text-right"
                          style={{ color: cfg.accentColor, fontSize: "20px", fontFamily: "var(--font-geist), monospace", fontWeight: 700 }}
                        >
                          {item.qty}×
                        </span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-sm">
                            <p className="font-bold" style={{ color: "#edf4ff", fontSize: "15px" }}>
                              {item.name}
                            </p>
                            <span className="text-xs font-bold text-slate-300">{getStockText(item.name)}</span>
                          </div>
                          {item.notes && (
                            <p className="mt-xs italic" style={{ color: "rgba(237,244,255,0.45)", fontSize: "12px" }}>
                              {item.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Card Footer */}
                  <div className="p-lg pt-md" style={{ borderTop: "1px solid rgba(140,113,102,0.2)" }}>
                    {/* Time info */}
                    <div className="flex justify-between items-center mb-md">
                      <div className="flex items-center gap-xs" style={{ color: "rgba(237,244,255,0.4)" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>schedule</span>
                        <span className="font-label-md" style={{ fontSize: "12px" }}>{timeStr}</span>
                      </div>
                      <div className="flex items-center gap-xs font-bold"
                        style={{ color: cfg.elapsedColor, fontSize: "13px", fontFamily: "var(--font-geist), monospace" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                          {cfg.elapsedIcon}
                        </span>
                        {getElapsedStr(order.createdAt)}
                      </div>
                    </div>

                    {/* Action button */}
                    <div className="flex flex-col gap-2">
                      {cfg.nextAction && (
                        <button
                          onClick={() => handleAction(order.id, cfg.nextAction!.action)}
                          className="w-full py-sm rounded-xl font-bold transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-sm"
                          style={{
                            background: order.status === "completed"
                              ? "linear-gradient(135deg, #475569, #334155)"
                              : order.status === "ready"
                              ? "linear-gradient(135deg, #16a34a, #15803d)"
                              : "linear-gradient(135deg, #9e3d00, #c64f00)",
                            color: "white",
                            fontSize: "13px",
                            letterSpacing: "0.05em",
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                            {order.status === "completed" ? "undo" : order.status === "ready" ? "check_circle" : order.status === "preparing" ? "done_all" : "play_arrow"}
                          </span>
                          {cfg.nextAction.label}
                        </button>
                      )}
                    {order.table?.number && order.status !== "cancelled" && order.status !== "completed" && (
                      <button
                        onClick={() => handleCallWaiter(order.table?.number || null)}
                        className="w-full py-sm rounded-xl font-bold transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-sm"
                        style={{
                          background: "linear-gradient(135deg, #0f766e, #115e59)",
                          color: "white",
                          fontSize: "13px",
                          letterSpacing: "0.05em",
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                          notifications_active
                        </span>
                        CALL WAITER
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </main>

      {actionToast && (
        <div className="fixed top-4 left-1/2 z-50 transform -translate-x-1/2 max-w-3xl w-[calc(100%-32px)] px-4 pointer-events-none">
          <div className="flex items-start gap-sm rounded-[28px] border border-white/10 bg-[#162b41] px-lg py-md shadow-[0_28px_80px_rgba(0,0,0,0.25)] backdrop-blur-xl text-sm text-white">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg">
              <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>notifications</span>
            </span>
            <div className="flex-1 leading-6 font-semibold">
              {actionToast}
            </div>
          </div>
        </div>
      )}

      {notifModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="notif-dialog-title" aria-describedby="notif-dialog-description">
          <div className="absolute inset-0 bg-black/50" onClick={() => setNotifModalOpen(false)} />
          <div className="relative w-full max-w-xl min-w-[320px] max-h-[calc(100vh-64px)] overflow-y-auto rounded-3xl bg-background border border-outline-variant p-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>

            <div className="space-y-md">
              <div>
                <label className="block text-sm font-semibold mb-2">Target</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["WAITER", "OWNER", "BOTH"] as const).map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setNotifTargets(target)}
                      className={`rounded-2xl px-md py-sm text-sm font-semibold transition-colors border ${notifTargets === target ? "border-primary bg-primary/10 text-primary" : "border-outline-variant bg-surface-container text-on-surface"}`}
                    >
                      {notifTargetLabels[target]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Message</label>
                <textarea
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-outline-variant bg-surface-container p-md text-sm text-on-surface focus:border-primary focus:outline-none"
                  placeholder="Write a short alert or instruction"
                />
              </div>

              <div className="flex justify-end gap-sm">
                <button
                  type="button"
                  onClick={() => setNotifModalOpen(false)}
                  className="px-md py-sm rounded-2xl border border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendNotification}
                  disabled={notifSending || !notifMessage.trim()}
                  className={`px-md py-sm rounded-2xl font-bold transition-colors ${notifSending || !notifMessage.trim() ? "bg-slate-600 text-slate-200 cursor-not-allowed" : "bg-primary text-on-primary hover:bg-primary-hover"}`}
                >
                  {notifSending ? "Sending..." : "Send Notification"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {notifPanelOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setNotifPanelOpen(false)} />
          <div className="relative w-full max-w-3xl max-h-[calc(100vh-80px)] overflow-hidden rounded-3xl bg-background border border-outline-variant shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant px-lg py-md">
              <div>
                <h2 className="font-bold text-lg">Notifications</h2>
                <p className="text-sm text-on-surface-variant mt-1">Recent received alerts and order updates.</p>
              </div>
              <div className="flex items-center gap-sm">
                <div className="flex items-center gap-sm">
                  <button
                    onClick={toggleSound}
                    className="flex items-center gap-xs px-sm py-[6px] rounded-xl font-bold text-xs border border-outline-variant hover:bg-surface-container-high transition-all"
                    style={{ color: soundEnabled ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}
                    title={soundEnabled ? "Mute" : "Unmute"}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                      {soundEnabled ? "volume_up" : "volume_off"}
                    </span>
                  </button>

                  <div className="flex items-center gap-xs">
                    <label className="text-xs font-semibold" htmlFor="sound-volume" style={{ color: soundEnabled ? "var(--color-on-surface)" : "var(--color-on-surface-variant)" }}>
                      Volume
                    </label>
                    <input
                      id="sound-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      disabled={!soundEnabled}
                      className="h-2 w-40 accent-primary border border-outline-variant rounded-full bg-surface-container-lowest"
                      style={{ opacity: soundEnabled ? 1 : 0.4 }}
                    />
                    <span className="text-xs" style={{ color: soundEnabled ? "var(--color-on-surface)" : "var(--color-on-surface-variant)" }}>
                      {Math.round(volume * 100)}%
                    </span>
                    <button
                      onClick={async () => {
                        if (!soundEnabled) return;
                        await unlockAudio();
                        await playAlert("ping", volume);
                      }}
                      className="px-2 py-[6px] rounded-xl text-xs border border-outline-variant hover:bg-surface-container-high transition-all"
                      type="button"
                    >
                      Test
                    </button>
                  </div>
                </div>
                {notifications.length > 0 && (
                  <button
                    onClick={() => handleMarkRead()}
                    className="px-sm py-[6px] rounded-xl font-bold text-xs bg-primary text-white hover:opacity-90 shadow-sm transition-all"
                  >
                    Mark All Read
                  </button>
                )}

                {notifications.length > 0 && (
                  <button
                    onClick={handleDeleteAll}
                    className="px-sm py-[6px] rounded-xl font-bold text-xs border border-outline-variant text-on-surface-variant hover:bg-surface-container-high transition-all"
                  >
                    Clear
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setNotifPanelOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-surface-container hover:bg-surface-container-high transition-colors"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="max-h-[calc(100vh-180px)] overflow-y-auto p-lg space-y-sm">
              {notifications.length === 0 ? (
                <div className="rounded-3xl border border-outline-variant bg-surface-container p-lg text-center text-on-surface-variant">
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n) => {
                  const timeStr = new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                  const dateStr = new Date(n.createdAt).toLocaleDateString([], { month: "short", day: "numeric" });
                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.read) {
                          handleMarkRead(n.id);
                        }
                      }}
                      className={`group flex gap-md rounded-3xl border p-md transition ${n.read ? "border-outline-variant bg-background" : "border-primary/20 bg-surface-container-lowest shadow-sm cursor-pointer"}`}
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ backgroundColor: n.color }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>{n.icon}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-sm">
                          <div>
                            <p className="font-semibold text-sm text-on-surface">{n.title}</p>
                            <p className="text-xs text-on-surface-variant mt-1 leading-snug">{n.description}</p>
                          </div>
                          <span className="text-[11px] text-on-surface-variant whitespace-nowrap">{dateStr} • {timeStr}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {stockPanelOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setStockPanelOpen(false)} />
          <aside className="relative ml-auto w-full max-w-[520px] h-full overflow-y-auto custom-scrollbar bg-background border-l border-outline-variant p-lg">
            <div className="flex items-center justify-between mb-lg">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-on-surface-variant">Inventory</p>
                <h2 className="font-bold text-lg text-on-surface">Stock Management</h2>
              </div>
              <button onClick={() => setStockPanelOpen(false)} className="w-9 h-9 rounded-full flex items-center justify-center bg-surface-container hover:bg-surface-container-high transition-colors">
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <InventoryManager initialItems={inventoryItems} />
          </aside>
        </div>
      )}

      {/* ── Status Footer ── */}
      <footer
        className="fixed bottom-0 left-0 w-full z-50 flex justify-between items-center px-lg"
        style={{
          height: "44px",
          backgroundColor: "#152636",
          borderTop: "1px solid rgba(140,113,102,0.1)",
        }}
      >
        <div className="flex gap-lg">
          <span className="flex items-center gap-xs font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.4)" }}>
            <span className="w-2 h-2 rounded-full bg-green-500" />
            System Online
          </span>
          <span className="flex items-center gap-xs font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.4)" }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#9e3d00" }} />
            Polling Active
          </span>
        </div>
        <div className="font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.3)" }}>
          Naklo KDS Live
        </div>
      </footer>
    </div>
  );
}
