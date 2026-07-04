"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Restaurant {
  id: string;
  name: string;
  slug: string;
  address?: string | null;
  phone?: string | null;
  cuisine?: string | null;
  plan: string;
  active: boolean;
  createdAt: string;
  users: User[];
  _count: {
    orders: number;
  };
}

const PLAN_COLORS: Record<string, { bg: string; color: string }> = {
  FREE:       { bg: "rgba(100,116,139,0.1)",  color: "#64748b" },
  PRO:        { bg: "rgba(158,61,0,0.08)",     color: "var(--color-primary)" },
  ENTERPRISE: { bg: "rgba(124,58,237,0.1)",   color: "#7c3aed" },
};
const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  active:    { bg: "rgba(22,163,74,0.1)",    color: "#16a34a" },
  suspended: { bg: "rgba(186,26,26,0.1)",    color: "var(--color-error)" },
};

const navItems = [
  { icon: "dashboard",          label: "Overview",            section: "overview" },
  { icon: "storefront",         label: "Restaurants",         section: "restaurants" },
  { icon: "payments",           label: "Plans & Pricing",     section: "plans" },
  { icon: "campaign",           label: "Global Broadcasts",   section: "broadcasts" },
  { icon: "monitor_heart",      label: "System Health",       section: "health" },
];

export default function AdminPanelPage() {
  const [section, setSection] = useState("overview");
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("All");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // New Restaurant Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newRestName, setNewRestName] = useState("");
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newCredentials, setNewCredentials] = useState<{ email: string; password: string } | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Confirmation Window State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    type: "danger" | "warning" | "primary";
    onConfirm: () => void;
  } | null>(null);

  // Platform Plans Management State
  const [platformPlans, setPlatformPlans] = useState<any[]>([]);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [editPriceDzd, setEditPriceDzd] = useState<number>(0);
  const [editPriceSemiAnnual, setEditPriceSemiAnnual] = useState<number>(0);
  const [editPriceYearly, setEditPriceYearly] = useState<number>(0);
  const [editPlanDesc, setEditPlanDesc] = useState("");
  const [editPlanTags, setEditPlanTags] = useState("");
  const [editPlanFeatures, setEditPlanFeatures] = useState("");

  const [showAddPlanModal, setShowAddPlanModal] = useState(false);
  const [newPlanName, setNewPlanName] = useState("");
  const [newPlanPrice, setNewPlanPrice] = useState("");
  const [newPlanPriceSemi, setNewPlanPriceSemi] = useState("");
  const [newPlanPriceYearly, setNewPlanPriceYearly] = useState("");
  const [newPlanDesc, setNewPlanDesc] = useState("");
  const [newPlanTags, setNewPlanTags] = useState("");
  const [newPlanFeatures, setNewPlanFeatures] = useState("");

  const [planBillingCycle, setPlanBillingCycle] = useState<"monthly" | "semiAnnual" | "yearly">("monthly");

  // Platform Broadcasts & Maintenance State
  const [broadcastInput, setBroadcastInput] = useState("");
  const [activeBroadcast, setActiveBroadcast] = useState<string | null>("System update scheduled for 02:00 AM UTC.");
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Owner Password Reset Modal State
  const [resetModalData, setResetModalData] = useState<{ restaurant: Restaurant; newPass: string } | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const fetchRestaurants = async () => {
    try {
      const res = await fetch("/api/admin-panel/restaurants");
      if (res.ok) {
        const data = await res.json();
        setRestaurants(data.restaurants || []);
      }
    } catch {}
    setIsLoading(false);
  };

  const fetchPlans = async () => {
    try {
      const res = await fetch("/api/plans");
      if (res.ok) {
        const data = await res.json();
        if (data.plans && data.plans.length > 0) {
          setPlatformPlans(data.plans.map((p: any) => {
            let parsedFeatures: string[] = [];
            if (typeof p.features === "string") {
              try {
                const arr = JSON.parse(p.features);
                parsedFeatures = arr.map((f: any) => typeof f === "string" ? f : f.text);
              } catch {
                parsedFeatures = [];
              }
            }
            let parsedTags: string[] = [];
            if (typeof p.tags === "string") {
              try {
                parsedTags = JSON.parse(p.tags);
              } catch {
                parsedTags = [];
              }
            }
            return {
              id: p.id,
              name: p.name,
              priceDzd: p.priceDzd,
              priceSemiAnnual: p.priceSemiAnnual !== undefined && p.priceSemiAnnual !== null ? p.priceSemiAnnual : Math.round(p.priceDzd * 6 * 0.9),
              priceYearly: p.priceYearly !== undefined && p.priceYearly !== null ? p.priceYearly : Math.round(p.priceDzd * 12 * 0.8),
              description: p.description || "",
              tags: parsedTags,
              tagsStr: parsedTags.join(", "),
              interval: "mo",
              featuresList: parsedFeatures,
              rawFeaturesStr: parsedFeatures.join("\n"),
              activeCount: restaurants.filter((r) => r.plan === p.id).length,
            };
          }));
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetchRestaurants();
  }, []);

  useEffect(() => {
    if (restaurants.length > 0) {
      fetchPlans();
    } else {
      // Still fetch plans initially even if no restaurants are loaded yet
      fetchPlans();
    }
  }, [restaurants]);

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRestName || !newOwnerName || !newOwnerEmail) return;
    setIsCreating(true);

    try {
      const res = await fetch("/api/admin-panel/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newRestName,
          ownerName: newOwnerName,
          ownerEmail: newOwnerEmail,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setNewCredentials(data.credentials);
        showToast("Restaurant created successfully!");
        fetchRestaurants();
      } else {
        const data = await res.json();
        showToast(`❌ Error: ${data.error || "Failed to create"}`);
      }
    } catch {
      showToast("❌ Network error");
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    try {
      const res = await fetch(`/api/admin-panel/restaurants/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !currentActive }),
      });
      if (res.ok) {
        showToast(currentActive ? "Restaurant suspended" : "Restaurant reactivated!");
        setSelectedRestaurant(null);
        fetchRestaurants();
      }
    } catch {
      showToast("❌ Error updating restaurant status");
    }
  };

  const handleDeleteRestaurant = async (id: string) => {
    try {
      const res = await fetch(`/api/admin-panel/restaurants/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Restaurant deleted permanently");
        setSelectedRestaurant(null);
        fetchRestaurants();
      }
    } catch {
      showToast("❌ Error deleting restaurant");
    }
  };

  const triggerToggleActive = (r: Restaurant) => {
    const isSuspending = r.active;
    setConfirmModal({
      isOpen: true,
      title: isSuspending ? `Suspend ${r.name}?` : `Reactivate ${r.name}?`,
      message: isSuspending
        ? `Are you sure you want to suspend "${r.name}"? Staff and customers will temporarily lose access to live services.`
        : `Are you sure you want to reactivate "${r.name}"? Full system access will be restored immediately.`,
      confirmLabel: isSuspending ? "Suspend Restaurant" : "Reactivate Restaurant",
      type: isSuspending ? "danger" : "primary",
      onConfirm: () => {
        handleToggleActive(r.id, r.active);
        setConfirmModal(null);
      },
    });
  };

  const triggerDeleteRestaurant = (r: Restaurant) => {
    setConfirmModal({
      isOpen: true,
      title: `Delete ${r.name}?`,
      message: `Are you absolutely sure you want to PERMANENTLY delete "${r.name}"? This action cannot be undone and will erase all associated items, tables, and order history.`,
      confirmLabel: "Permanently Delete",
      type: "danger",
      onConfirm: () => {
        handleDeleteRestaurant(r.id);
        setConfirmModal(null);
      },
    });
  };

  const triggerResetOwnerPassword = (r: Restaurant) => {
    setConfirmModal({
      isOpen: true,
      title: `Reset Owner Password for ${r.name}?`,
      message: `Generate new temporary login credentials for owner "${r.users[0]?.name || "Owner"}" (${r.users[0]?.email || "N/A"})?`,
      confirmLabel: "Generate New Password",
      type: "primary",
      onConfirm: () => {
        const generatedPass = `NakloPass_${Math.random().toString(36).slice(-6)}`;
        setResetModalData({ restaurant: r, newPass: generatedPass });
        setConfirmModal(null);
        showToast("New password generated!");
      },
    });
  };

  const handleSavePlanPrice = async (planId: string) => {
    const featuresArray = editPlanFeatures
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: planId,
          priceDzd: editPriceDzd,
          priceSemiAnnual: editPriceSemiAnnual,
          priceYearly: editPriceYearly,
          description: editPlanDesc,
          tags: editPlanTags,
          features: featuresArray,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ Updated ${planId} plan!`);
        fetchPlans();
        setEditingPlan(null);
      } else {
        showToast(`❌ ${data.error || "Error updating plan"}`);
      }
    } catch (err: any) {
      showToast(`❌ Network error: ${err?.message || ""}`);
    }
  };

  const handleAddNewPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName || !newPlanPrice) return;

    const featuresArray = newPlanFeatures
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPlanName,
          priceDzd: newPlanPrice,
          priceSemiAnnual: newPlanPriceSemi ? Number(newPlanPriceSemi) : undefined,
          priceYearly: newPlanPriceYearly ? Number(newPlanPriceYearly) : undefined,
          description: newPlanDesc || "Custom plan tier",
          tags: newPlanTags,
          features: featuresArray,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ Created plan: ${newPlanName}`);
        fetchPlans();
        setShowAddPlanModal(false);
        setNewPlanName("");
        setNewPlanPrice("");
        setNewPlanPriceSemi("");
        setNewPlanPriceYearly("");
        setNewPlanDesc("");
        setNewPlanTags("");
        setNewPlanFeatures("");
      } else {
        showToast(`❌ ${data.error || "Failed to create plan"}`);
      }
    } catch (err: any) {
      showToast(`❌ Network error: ${err?.message || ""}`);
    }
  };

  const handleDeletePlan = (plan: any) => {
    setConfirmModal({
      isOpen: true,
      title: `Delete "${plan.name}" Tier`,
      message: plan.activeCount > 0
        ? `⚠️ Note: ${plan.activeCount} restaurant(s) are currently on this plan. Deleting this tier will remove it from active options, but existing restaurants will keep this plan. It will remain in the filters tab to manage them.`
        : `Are you sure you want to permanently delete the "${plan.name}" plan tier? This action cannot be undone.`,
      confirmLabel: "Yes, Delete Tier",
      type: "danger",
      onConfirm: async () => {
        setConfirmModal(null);
        try {
          const res = await fetch("/api/plans", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: plan.id }),
          });
          const data = await res.json();
          if (res.ok) {
            showToast(`🗑️ Deleted "${plan.name}" tier`);
            fetchPlans();
          } else {
            showToast(`❌ ${data.error || "Failed to delete tier"}`);
          }
        } catch (err: any) {
          showToast(`❌ Network error: ${err?.message || ""}`);
        }
      },
    });
  };

  const handlePublishBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastInput.trim()) return;
    setActiveBroadcast(broadcastInput.trim());
    setBroadcastInput("");
    showToast("Broadcast message published to all restaurant portals!");
  };

  const filtered = restaurants.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase()) || r.slug.toLowerCase().includes(search.toLowerCase());
    const matchesPlan = planFilter === "All" || r.plan === planFilter;
    return matchesSearch && matchesPlan;
  });

  const activeCount = restaurants.filter((r) => r.active).length;

  return (
    <div className="min-h-screen flex font-body-md" style={{ backgroundColor: "var(--color-background)" }}>

      {/* ── Left Sidebar ── */}
      <aside className="fixed left-0 top-0 h-full w-64 flex flex-col py-lg z-40 border-r"
        style={{ backgroundColor: "var(--color-surface-container-lowest)", borderColor: "var(--color-outline-variant)" }}>

        <div className="px-lg mb-xl">
          <div className="flex items-center gap-sm mb-xs">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>admin_panel_settings</span>
            </div>
            <h1 className="font-display-lg text-[20px] font-bold" style={{ color: "var(--color-primary)" }}>Naklo</h1>
          </div>
          <p className="text-xs text-on-surface-variant opacity-60 pl-[40px]">Central Admin Portal</p>
        </div>

        <p className="px-lg mb-xs text-[10px] font-bold uppercase tracking-widest text-on-surface-variant opacity-40">Navigation</p>

        <nav className="flex-1 flex flex-col gap-xs px-sm">
          {navItems.map((item) => {
            const isActive = section === item.section;
            return (
              <button
                key={item.section}
                onClick={() => setSection(item.section)}
                className={`flex items-center gap-md rounded-xl px-md py-sm font-bold text-sm transition-all text-left ${
                  isActive ? "bg-primary/10 text-primary" : "hover:bg-surface-container-high text-on-surface-variant"
                }`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "20px", fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}>
                  {item.icon}
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto px-lg pt-md border-t border-outline-variant">
          <Link href="/login" className="flex items-center gap-md text-sm font-bold text-error hover:opacity-80 transition-opacity">
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>logout</span>
            Exit Admin
          </Link>
        </div>
      </aside>

      {/* ── Main Content Area ── */}
      <main className="pl-64 flex-1 min-h-screen">
        <div className="max-w-[1400px] mx-auto p-xl">

          {/* Top Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-xl">
            <div>
              <h1 className="font-display-lg text-3xl font-black capitalize">
                {section === "plans" ? "Plans & Pricing" : section === "broadcasts" ? "Global Broadcasts" : section}
              </h1>
              <p className="text-sm text-on-surface-variant">Naklo platform central control suite</p>
            </div>
          </div>

          {/* Overview Section */}
          {section === "overview" && (
            <div className="space-y-xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
                {[
                  { icon: "storefront",     label: "Total Restaurants",  value: restaurants.length.toString(),         color: "var(--color-primary)" },
                  { icon: "check_circle",   label: "Active Restaurants",  value: activeCount.toString(),                color: "#16a34a" },
                  { icon: "payments",       label: "Monthly Platform MRR", value: `${restaurants.length * 4500} DZD`,   color: "#7c3aed" },
                ].map((s) => (
                  <div key={s.label} className="p-lg rounded-3xl border border-outline-variant flex items-center gap-lg bg-surface-container-lowest shadow-sm">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${s.color}15`, color: s.color }}>
                      <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{s.label}</p>
                      <p className="font-display-lg text-3xl font-black mt-xs">{s.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-xl rounded-3xl border border-outline-variant bg-surface-container-lowest">
                <div className="flex justify-between items-center mb-lg">
                  <h2 className="font-bold text-lg">Recent Restaurant Signups</h2>
                  <button onClick={() => setSection("restaurants")} className="text-sm font-bold text-primary hover:underline">View all</button>
                </div>
                <div className="space-y-sm">
                  {restaurants.slice(0, 5).map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-md rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer"
                      onClick={() => { setSelectedRestaurant(r); setSection("restaurants"); }}>
                      <div className="flex items-center gap-md">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                          {r.name[0]}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{r.name}</p>
                          <p className="text-xs text-on-surface-variant">Owner: {r.users[0]?.name || "N/A"}</p>
                        </div>
                      </div>
                      <span className="px-md py-xs rounded-full text-xs font-bold capitalize" style={{ backgroundColor: PLAN_COLORS[r.plan]?.bg, color: PLAN_COLORS[r.plan]?.color }}>
                        {r.plan}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Restaurants Section */}
          {section === "restaurants" && (
            <div className="space-y-lg">
              <div className="flex flex-col lg:flex-row gap-md items-center justify-between">
                <div className="relative w-full lg:w-80">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
                  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search restaurants by name or slug..."
                    className="w-full pl-xl pr-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md focus:outline-none focus:border-primary" />
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-md w-full lg:w-auto justify-end">
                  {/* Dynamic Plan Filters — includes deleted plans still in use */}
                  <div className="flex flex-wrap gap-xs bg-surface-container-low p-xs rounded-xl">
                    {["All", ...Array.from(new Set([
                      ...platformPlans.map((p) => p.id),
                      ...restaurants.map((r) => r.plan),
                    ]))].map((p) => (
                      <button key={p} onClick={() => setPlanFilter(p)}
                        className={`px-md py-xs rounded-lg text-xs font-bold transition-all ${planFilter === p ? "bg-primary text-white shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}>
                        {p}
                      </button>
                    ))}
                  </div>

                  {/* Add Restaurant Button exclusively in Restaurants tab */}
                  <button
                    onClick={() => { setNewCredentials(null); setNewRestName(""); setNewOwnerName(""); setNewOwnerEmail(""); setShowAddModal(true); }}
                    className="px-md py-sm rounded-xl font-bold text-white text-sm flex items-center gap-xs transition-all hover:scale-105 shadow-md flex-shrink-0"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
                    Add Restaurant
                  </button>
                </div>
              </div>

              {isLoading ? (
                <div className="p-2xl text-center text-on-surface-variant font-bold">Loading restaurants...</div>
              ) : filtered.length === 0 ? (
                <div className="p-2xl text-center text-on-surface-variant font-bold bg-surface-container-lowest rounded-3xl border">No restaurants found.</div>
              ) : (
                <div className="rounded-3xl border border-outline-variant overflow-hidden bg-surface-container-lowest shadow-sm">
                  <div className="grid grid-cols-12 px-lg py-md border-b text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                    <div className="col-span-4">Restaurant</div>
                    <div className="col-span-3">Owner</div>
                    <div className="col-span-2">Plan</div>
                    <div className="col-span-2">Status</div>
                    <div className="col-span-1 text-right">Actions</div>
                  </div>
                  <div className="divide-y divide-outline-variant">
                    {filtered.map((r) => (
                      <div key={r.id} className="grid grid-cols-12 px-lg py-md items-center hover:bg-surface-container-low transition-colors">
                        <div className="col-span-4 flex items-center gap-md">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                            {r.name[0]}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{r.name}</p>
                            <p className="text-xs text-on-surface-variant">/{r.slug}</p>
                          </div>
                        </div>
                        <div className="col-span-3 text-sm">
                          <p className="font-bold">{r.users[0]?.name || "N/A"}</p>
                          <p className="text-xs text-on-surface-variant">{r.users[0]?.email}</p>
                        </div>
                        <div className="col-span-2">
                          <span className="px-md py-xs rounded-full text-xs font-bold" style={{ backgroundColor: PLAN_COLORS[r.plan]?.bg, color: PLAN_COLORS[r.plan]?.color }}>
                            {r.plan}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="px-md py-xs rounded-full text-xs font-bold" style={{ backgroundColor: r.active ? STATUS_COLORS.active.bg : STATUS_COLORS.suspended.bg, color: r.active ? STATUS_COLORS.active.color : STATUS_COLORS.suspended.color }}>
                            {r.active ? "Active" : "Suspended"}
                          </span>
                        </div>
                        <div className="col-span-1 text-right">
                          <button onClick={() => setSelectedRestaurant(r)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant ml-auto">
                            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>chevron_right</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* Plans & Pricing Section */}
          {section === "plans" && (
            <div className="space-y-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
                <div>
                  <h2 className="font-bold text-xl mb-xs">Platform Plan Tiers</h2>
                  <p className="text-sm text-on-surface-variant">Configure subscription pricing and features offered to restaurants across Algeria.</p>
                </div>
                <div className="flex items-center gap-md flex-wrap">
                  {/* Billing cycle preview switcher */}
                  <div className="flex gap-xs bg-surface-container-low p-xs rounded-xl border border-outline-variant">
                    {[
                      { key: "monthly", label: "Monthly" },
                      { key: "semiAnnual", label: "6 Months" },
                      { key: "yearly", label: "Yearly" }
                    ].map((b) => (
                      <button key={b.key} onClick={() => setPlanBillingCycle(b.key as any)}
                        className={`px-md py-xs rounded-lg text-xs font-bold transition-all ${planBillingCycle === b.key ? "bg-primary text-white shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}>
                        {b.label}
                      </button>
                    ))}
                  </div>

                  <button onClick={() => setShowAddPlanModal(true)} className="px-md py-sm rounded-xl font-bold text-sm bg-surface-container-high border hover:bg-surface-container transition-all flex items-center gap-xs">
                    <span className="material-symbols-outlined text-sm">add</span>
                    Add Custom Plan Tier
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-xl">
                {platformPlans.map((plan) => (
                  <div key={plan.id} className="p-xl rounded-3xl border border-outline-variant bg-surface-container-lowest shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-md">
                        <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">{plan.id}</span>
                        <div className="flex items-center gap-xs flex-wrap">
                          {plan.tags && plan.tags.length > 0 && plan.tags.map((tag: string, idx: number) => (
                            <span key={idx} className="px-sm py-[2px] rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-600 border border-amber-500/20">
                              {tag}
                            </span>
                          ))}
                          <span className="px-sm py-[2px] rounded-full text-xs font-bold bg-primary/10 text-primary">
                            {plan.activeCount} Active Subscribers
                          </span>
                        </div>
                      </div>
                      <h3 className="font-display-lg text-2xl font-bold mb-xs">{plan.name}</h3>
                      <p className="text-xs text-on-surface-variant mb-md">{plan.description}</p>

                      <div className="my-md flex items-baseline gap-xs">
                        <span className="font-display-lg text-4xl font-black">
                          {planBillingCycle === "monthly"
                            ? plan.priceDzd.toLocaleString()
                            : planBillingCycle === "semiAnnual"
                            ? plan.priceSemiAnnual.toLocaleString()
                            : plan.priceYearly.toLocaleString()}
                        </span>
                        <span className="text-sm text-on-surface-variant font-bold">
                          DZD / {planBillingCycle === "monthly" ? "mo" : planBillingCycle === "semiAnnual" ? "6 mo" : "yr"}
                        </span>
                      </div>

                      <div className="space-y-xs my-lg">
                        {(plan.featuresList || []).map((f: string, i: number) => (
                          <div key={i} className="flex items-center gap-xs text-sm text-on-surface-variant">
                            <span className="material-symbols-outlined text-primary" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-sm mt-md">
                      <button
                        onClick={() => {
                          setEditingPlan(plan);
                          setEditPriceDzd(plan.priceDzd);
                          setEditPriceSemiAnnual(plan.priceSemiAnnual || 0);
                          setEditPriceYearly(plan.priceYearly || 0);
                          setEditPlanDesc(plan.description);
                          setEditPlanTags(plan.tagsStr);
                          setEditPlanFeatures(plan.rawFeaturesStr);
                        }}
                        className="flex-1 py-sm rounded-xl font-bold text-sm border border-primary text-primary hover:bg-primary/10 transition-colors flex items-center justify-center gap-xs"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>edit</span>
                        Edit Tier
                      </button>
                      <button
                        onClick={() => handleDeletePlan(plan)}
                        className="px-md py-sm rounded-xl font-bold text-sm border border-error/40 text-error hover:bg-error/10 transition-colors flex items-center justify-center gap-xs"
                        title="Delete this plan tier"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Global Broadcasts & Announcements Section */}
          {section === "broadcasts" && (
            <div className="space-y-xl max-w-3xl">
              <div className="p-xl rounded-3xl border border-outline-variant bg-surface-container-lowest shadow-sm space-y-lg">
                <div>
                  <h2 className="font-bold text-xl mb-xs">Broadcast Announcement</h2>
                  <p className="text-sm text-on-surface-variant">Send a live notification banner displayed at the top of every restaurant owner's portal across Algeria.</p>
                </div>

                <form onSubmit={handlePublishBroadcast} className="space-y-md">
                  <div>
                    <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Banner Message</label>
                    <textarea
                      rows={3}
                      value={broadcastInput}
                      onChange={(e) => setBroadcastInput(e.target.value)}
                      placeholder="e.g. Scheduled maintenance this Sunday from 02:00 to 03:00 AM UTC. Systems will remain online."
                      className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-low text-body-md focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="flex gap-md items-center justify-between">
                    <button type="submit" className="px-lg py-md rounded-2xl font-bold text-white bg-primary hover:opacity-90 transition-opacity">
                      Publish Broadcast Banner
                    </button>
                    {activeBroadcast && (
                      <button type="button" onClick={() => { setActiveBroadcast(null); showToast("Broadcast cleared."); }} className="text-xs font-bold text-error hover:underline">
                        Clear Active Banner
                      </button>
                    )}
                  </div>
                </form>

                {activeBroadcast && (
                  <div className="p-md rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-md">
                    <span className="material-symbols-outlined text-amber-600" style={{ fontSize: "20px" }}>campaign</span>
                    <div>
                      <p className="text-xs font-bold uppercase text-amber-700 tracking-wider mb-xs">Currently Live Banner</p>
                      <p className="text-sm font-medium text-amber-900">{activeBroadcast}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Maintenance Mode Toggle */}
              <div className="p-xl rounded-3xl border border-outline-variant bg-surface-container-lowest shadow-sm flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-lg mb-xs">Platform Maintenance Mode</h3>
                  <p className="text-sm text-on-surface-variant">When enabled, new customer orders are paused platform-wide during scheduled upgrades.</p>
                </div>
                <button
                  onClick={() => {
                    const next = !maintenanceMode;
                    setMaintenanceMode(next);
                    showToast(next ? "⚠️ Maintenance mode enabled!" : "✅ Platform operational!");
                  }}
                  className={`px-lg py-md rounded-2xl font-bold text-sm text-white transition-all ${
                    maintenanceMode ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {maintenanceMode ? "Disable Maintenance Mode" : "Enable Maintenance Mode"}
                </button>
              </div>
            </div>
          )}

          {/* System Health Section */}
          {section === "health" && (
            <div className="space-y-xl">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
                {[
                  { label: "API Uptime",     value: "100.00%", icon: "cloud_done",    color: "#16a34a", status: "Healthy" },
                  { label: "DB Latency",     value: "1ms",   icon: "speed",         color: "#16a34a", status: "Good" },
                  { label: "Total Restaurants",value: restaurants.length.toString(), icon: "wifi", color: "var(--color-primary)", status: "Active" },
                  { label: "Error Rate",     value: "0.00%",  icon: "error",         color: "#16a34a", status: "None" },
                ].map((s) => (
                  <div key={s.label} className="p-lg rounded-3xl border border-outline-variant bg-surface-container-lowest shadow-sm">
                    <span className="material-symbols-outlined mb-md block" style={{ fontSize: "28px", color: s.color, fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    <p className="font-bold text-2xl">{s.value}</p>
                    <p className="text-xs text-on-surface-variant mt-xs">{s.label}</p>
                    <span className="text-xs font-bold mt-sm inline-block px-sm py-[2px] rounded-full" style={{ backgroundColor: `${s.color}15`, color: s.color }}>{s.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Restaurant Detail Panel (Slide-Over Drawer) ── */}
      {selectedRestaurant && (
        <>
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={() => setSelectedRestaurant(null)} />
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-[480px] shadow-2xl overflow-y-auto bg-surface-container-lowest">
            <div className="flex justify-between items-center p-xl border-b border-outline-variant">
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  {selectedRestaurant.name[0]}
                </div>
                <div>
                  <h2 className="font-bold text-lg">{selectedRestaurant.name}</h2>
                  <p className="text-sm text-on-surface-variant">Owner: {selectedRestaurant.users[0]?.name || "N/A"}</p>
                </div>
              </div>
              <button onClick={() => setSelectedRestaurant(null)} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant">
                <span className="material-symbols-outlined" style={{ fontSize: "22px" }}>close</span>
              </button>
            </div>

            <div className="p-xl space-y-lg">
              <div className="grid grid-cols-2 gap-md">
                {[
                  { label: "Plan",    value: selectedRestaurant.plan,    color: PLAN_COLORS[selectedRestaurant.plan]?.color },
                  { label: "Status",  value: selectedRestaurant.active ? "Active" : "Suspended",  color: selectedRestaurant.active ? STATUS_COLORS.active?.color : STATUS_COLORS.suspended?.color },
                  { label: "Total Orders", value: `${selectedRestaurant._count?.orders || 0}`, color: "var(--color-primary)" },
                  { label: "Slug",    value: `/${selectedRestaurant.slug}`, color: "var(--color-on-surface)" },
                ].map((s) => (
                  <div key={s.label} className="p-md rounded-2xl bg-surface-container">
                    <p className="text-xs font-bold uppercase tracking-wider mb-xs text-on-surface-variant">{s.label}</p>
                    <p className="font-bold capitalize" style={{ color: s.color }}>{s.value}</p>
                  </div>
                ))}
              </div>

              {/* Locked Paid Subscription Badge */}
              <div className="p-md rounded-2xl border bg-surface-container-low border-outline-variant space-y-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Subscription Plan</span>
                  <span className="px-sm py-[2px] rounded-full text-xs font-bold" style={{ backgroundColor: PLAN_COLORS[selectedRestaurant.plan]?.bg, color: PLAN_COLORS[selectedRestaurant.plan]?.color }}>
                    {selectedRestaurant.plan} (Paid)
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  This restaurant is currently on the <strong>{selectedRestaurant.plan}</strong> paid tier. Subscriptions are billed and selected directly by the restaurant.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-sm pt-md border-t border-outline-variant">
                <button onClick={() => triggerResetOwnerPassword(selectedRestaurant)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left text-on-surface">
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: "20px" }}>key</span>
                  <span className="font-bold">Reset Owner Password</span>
                </button>

                <button onClick={() => triggerToggleActive(selectedRestaurant)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: selectedRestaurant.active ? "var(--color-error)" : "#16a34a" }}>
                    {selectedRestaurant.active ? "block" : "check_circle"}
                  </span>
                  <span className="font-bold" style={{ color: selectedRestaurant.active ? "var(--color-error)" : "#16a34a" }}>
                    {selectedRestaurant.active ? "Suspend Restaurant" : "Activate Restaurant"}
                  </span>
                </button>

                <button onClick={() => triggerDeleteRestaurant(selectedRestaurant)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-red-50 transition-colors text-left text-error">
                  <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>delete</span>
                  <span className="font-bold">Delete Restaurant</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Confirmation Window Modal ── */}
      {confirmModal && confirmModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-md animate-fade-in">
          <div className="bg-background w-full max-w-[440px] rounded-3xl p-xl shadow-2xl relative border border-outline-variant text-center space-y-md">
            <div className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
              confirmModal.type === "danger" ? "bg-red-100 text-red-600" : "bg-primary/10 text-primary"
            }`}>
              <span className="material-symbols-outlined text-3xl font-bold">
                {confirmModal.type === "danger" ? "warning" : "help_outline"}
              </span>
            </div>

            <div>
              <h3 className="font-display-md text-2xl font-bold mb-xs">{confirmModal.title}</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed px-sm">{confirmModal.message}</p>
            </div>

            <div className="flex gap-sm pt-sm">
              <button onClick={() => setConfirmModal(null)}
                className="flex-1 py-md rounded-2xl font-bold text-sm bg-surface-container-high border hover:bg-surface-container transition-colors">
                Cancel
              </button>
              <button onClick={confirmModal.onConfirm}
                className={`flex-1 py-md rounded-2xl font-bold text-sm text-white transition-all shadow-md ${
                  confirmModal.type === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-primary hover:opacity-90"
                }`}>
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Generated Password Modal ── */}
      {resetModalData && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-md">
          <div className="bg-background w-full max-w-[420px] rounded-3xl p-xl shadow-2xl relative border text-center space-y-md">
            <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 mx-auto flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl">key</span>
            </div>
            <div>
              <h3 className="font-bold text-xl mb-xs">Temporary Password Generated</h3>
              <p className="text-sm text-on-surface-variant">Provide this temporary password to owner <strong>{resetModalData.restaurant.users[0]?.name || "Owner"}</strong>.</p>
            </div>
            <div className="bg-surface-container-lowest p-md rounded-2xl border font-mono text-left space-y-xs text-sm">
              <p><strong>Email:</strong> {resetModalData.restaurant.users[0]?.email}</p>
              <p><strong>New Password:</strong> {resetModalData.newPass}</p>
            </div>
            <button onClick={() => setResetModalData(null)} className="w-full py-md rounded-2xl font-bold text-white bg-primary hover:opacity-90 transition-opacity">
              Done
            </button>
          </div>
        </div>
      )}

      {/* ── Edit Plan Modal ── */}
      {editingPlan && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[480px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative space-y-md overflow-y-auto max-h-[90vh]">
            <button onClick={() => setEditingPlan(null)} className="absolute top-md right-md w-8 h-8 rounded-full flex items-center justify-center bg-surface-container-low">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
            <h3 className="font-bold text-xl">Edit {editingPlan.name} Tier</h3>
            
            <div className="space-y-md">
              <div className="grid grid-cols-3 gap-sm">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">Monthly (DZD)</label>
                  <input type="number" value={editPriceDzd} onChange={(e) => setEditPriceDzd(Number(e.target.value))}
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">6 Months (DZD)</label>
                  <input type="number" value={editPriceSemiAnnual} onChange={(e) => setEditPriceSemiAnnual(Number(e.target.value))}
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">Yearly (DZD)</label>
                  <input type="number" value={editPriceYearly} onChange={(e) => setEditPriceYearly(Number(e.target.value))}
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Description</label>
                <input type="text" value={editPlanDesc} onChange={(e) => setEditPlanDesc(e.target.value)} placeholder="e.g. For growing restaurants..."
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-sm" />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Tags (Optional)</label>
                <input type="text" value={editPlanTags} onChange={(e) => setEditPlanTags(e.target.value)} placeholder="e.g. MOST POPULAR, DISCOUNT, FREE TRIAL"
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-sm" />
                <p className="text-[10px] text-on-surface-variant mt-xs">Separate multiple tags with commas</p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Included Features (One feature per line)</label>
                <textarea rows={5} value={editPlanFeatures} onChange={(e) => setEditPlanFeatures(e.target.value)}
                  placeholder="Unlimited tables&#10;Digital NFC menu&#10;Full KDS with filters&#10;Multi-branch management"
                  className="w-full p-md rounded-xl border border-outline-variant bg-surface-container-lowest text-sm font-mono leading-relaxed" />
              </div>
            </div>

            <button onClick={() => handleSavePlanPrice(editingPlan.id)} className="w-full py-md rounded-2xl font-bold text-white bg-primary hover:opacity-90 transition-opacity mt-md">
              Save Plan Changes
            </button>
          </div>
        </div>
      )}

      {/* ── Add Custom Plan Tier Modal ── */}
      {showAddPlanModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[480px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative space-y-md overflow-y-auto max-h-[90vh]">
            <button onClick={() => setShowAddPlanModal(false)} className="absolute top-md right-md w-8 h-8 rounded-full flex items-center justify-center bg-surface-container-low">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
            <h3 className="font-bold text-xl">Add Custom Plan Tier</h3>
            <form onSubmit={handleAddNewPlan} className="space-y-md">
              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Plan Name</label>
                <input required type="text" value={newPlanName} onChange={(e) => setNewPlanName(e.target.value)} placeholder="e.g. VIP Enterprise"
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md" />
              </div>

              <div className="grid grid-cols-3 gap-sm">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">Monthly (DZD)*</label>
                  <input required type="number" value={newPlanPrice} onChange={(e) => setNewPlanPrice(e.target.value)} placeholder="e.g. 4900"
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">6 Months (DZD)</label>
                  <input type="number" value={newPlanPriceSemi} onChange={(e) => setNewPlanPriceSemi(e.target.value)} placeholder="Auto (10% off)"
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-xs">Yearly (DZD)</label>
                  <input type="number" value={newPlanPriceYearly} onChange={(e) => setNewPlanPriceYearly(e.target.value)} placeholder="Auto (20% off)"
                    className="w-full px-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest font-bold text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Description</label>
                <input type="text" value={newPlanDesc} onChange={(e) => setNewPlanDesc(e.target.value)} placeholder="e.g. For enterprise chains with custom SLAs"
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-sm" />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Tags (Optional)</label>
                <input type="text" value={newPlanTags} onChange={(e) => setNewPlanTags(e.target.value)} placeholder="e.g. MOST POPULAR, DISCOUNT, FREE TRIAL"
                  className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest text-sm" />
                <p className="text-[10px] text-on-surface-variant mt-xs">Separate multiple tags with commas</p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-on-surface-variant mb-xs">Included Features (One feature per line)</label>
                <textarea rows={5} value={newPlanFeatures} onChange={(e) => setNewPlanFeatures(e.target.value)}
                  placeholder="Multi-branch management&#10;Dedicated manager&#10;Custom integrations&#10;99.9% SLA"
                  className="w-full p-md rounded-xl border border-outline-variant bg-surface-container-lowest text-sm font-mono leading-relaxed" />
              </div>

              <button type="submit" className="w-full py-md rounded-2xl font-bold text-white bg-primary hover:opacity-90 transition-opacity mt-md">
                Create Plan Tier
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Add Restaurant Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[480px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative">
            <button onClick={() => setShowAddModal(false)} className="absolute top-md right-md w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low">
              <span className="material-symbols-outlined">close</span>
            </button>
            <h2 className="font-display-md text-2xl font-bold mb-md">Add New Restaurant</h2>

            {!newCredentials ? (
              <form onSubmit={handleCreateRestaurant} className="space-y-md">
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Restaurant Name</label>
                  <input required type="text" value={newRestName} onChange={(e) => setNewRestName(e.target.value)} className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-body-md" placeholder="e.g. Bella Italia" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Owner Name</label>
                  <input required type="text" value={newOwnerName} onChange={(e) => setNewOwnerName(e.target.value)} className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-body-md" placeholder="e.g. John Doe" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Owner Email</label>
                  <input required type="email" value={newOwnerEmail} onChange={(e) => setNewOwnerEmail(e.target.value)} className="w-full px-md py-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-body-md" placeholder="e.g. owner@example.com" />
                </div>
                <button type="submit" disabled={isCreating} className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 disabled:opacity-50 mt-lg" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  {isCreating ? "Creating..." : "Create Restaurant"}
                </button>
              </form>
            ) : (
              <div className="space-y-lg text-center pt-md">
                <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 mx-auto flex items-center justify-center">
                  <span className="material-symbols-outlined text-3xl">key</span>
                </div>
                <div>
                  <h3 className="font-bold text-lg mb-sm">Generated Owner Credentials</h3>
                  <p className="text-sm text-on-surface-variant mb-md">Copy these credentials and give them to the restaurant owner. They will not be shown again.</p>
                </div>
                <div className="bg-surface-container-lowest p-md rounded-2xl text-left border space-y-sm font-mono text-sm">
                  <p><strong>Email:</strong> {newCredentials.email}</p>
                  <p><strong>Password:</strong> {newCredentials.password}</p>
                </div>
                <button onClick={() => setShowAddModal(false)} className="w-full py-md rounded-2xl font-bold text-white" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
