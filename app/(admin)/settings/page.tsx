"use client";

import { useState, useEffect } from "react";

const tabs = ["General", "Hours", "Notifications"];
const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("General");
  const [toast, setToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [general, setGeneral] = useState({ name: "", phone: "", address: "", cuisine: "", kitchenCode: "", waiterCode: "", qrBaseUrl: "" });
  const [hours, setHours] = useState(
    DAYS.reduce((acc, d) => ({ ...acc, [d]: { open: true, from: "10:00", to: "22:00" } }), {} as Record<string, { open: boolean; from: string; to: string }>)
  );
  const [vat, setVat] = useState("19");
  const [serviceCharge, setServiceCharge] = useState("0");
  const [notifs, setNotifs] = useState({ newOrder: true, lowStock: true, staffLogin: false, dailySummary: true });
 
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };
 
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings");
        if (res.ok) {
          const data = await res.json();
          const r = data.restaurant;
          setGeneral({
            name: r.name ?? "",
            phone: r.phone ?? "",
            address: r.address ?? "",
            cuisine: r.cuisine ?? "",
            kitchenCode: r.kitchenCode ?? "",
            waiterCode: r.waiterCode ?? "",
            qrBaseUrl: r.qrBaseUrl ?? "",
          });
          if (r.settings) {
            setVat(String(r.settings.vatRate ?? 19));
            setServiceCharge(String(r.settings.serviceCharge ?? 0));
            setNotifs({
              newOrder: r.settings.notifNewOrder,
              lowStock: r.settings.notifLowStock,
              staffLogin: r.settings.notifStaffLogin,
              dailySummary: r.settings.notifDailySummary,
            });
            if (r.settings.openingHours && r.settings.openingHours !== "{}") {
              try { setHours(JSON.parse(r.settings.openingHours)); } catch {}
            }
          }
        }
      } catch {}
      setIsLoading(false);
    };
    loadSettings();
  }, []);
 
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: general.name,
          phone: general.phone,
          address: general.address,
          cuisine: general.cuisine,
          kitchenCode: general.kitchenCode,
          waiterCode: general.waiterCode,
          qrBaseUrl: general.qrBaseUrl,
          settings: {
            vatRate: parseFloat(vat) || 19,
            serviceCharge: parseFloat(serviceCharge) || 0,
            openingHours: JSON.stringify(hours),
            notifNewOrder: notifs.newOrder,
            notifLowStock: notifs.lowStock,
            notifStaffLogin: notifs.staffLogin,
            notifDailySummary: notifs.dailySummary,
          },
        }),
      });
      if (res.ok) {
        showToast("✅ Settings saved successfully!");
      } else {
        const data = await res.json();
        showToast(`❌ ${data.error || "Failed to save settings."}`);
      }
    } catch {
      showToast("❌ Network error.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col max-w-[800px]">
      <div className="mb-xl flex justify-between items-end">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">Settings</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">Manage your restaurant profile and system preferences.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-sm disabled:opacity-60"
          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
          {isSaving ? (
            <><span className="material-symbols-outlined animate-spin" style={{ fontSize: "18px" }}>progress_activity</span> Saving…</>
          ) : (
            <><span className="material-symbols-outlined" style={{ fontSize: "18px" }}>save</span> Save Changes</>
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-md border-b border-outline-variant mb-xl">
        {tabs.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className="pb-sm font-bold transition-colors relative"
            style={{ color: activeTab === tab ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}>
            {tab}
            {activeTab === tab && <div className="absolute bottom-0 left-0 w-full h-1 rounded-t-full bg-primary" />}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar pr-sm">

        {/* General */}
        {activeTab === "General" && (
          <div className="space-y-xl">
            <div className="flex items-center gap-lg">
              <div className="w-24 h-24 rounded-3xl bg-surface-container border-2 border-dashed border-outline-variant flex items-center justify-center flex-shrink-0 relative overflow-hidden group cursor-pointer hover:border-primary transition-colors"
                onClick={() => showToast("File upload coming soon")}>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:scale-110 transition-transform">add_photo_alternate</span>
              </div>
              <div>
                <h3 className="font-bold text-lg">Restaurant Logo</h3>
                <p className="text-sm text-on-surface-variant mt-1 mb-3">Upload your restaurant logo. Max 2MB, JPG or PNG.</p>
                <button onClick={() => showToast("File upload coming soon")}
                  className="px-md py-xs rounded-lg font-bold bg-surface-container-high border border-outline-variant text-sm hover:bg-surface-container transition-colors">
                  Choose File
                </button>
              </div>
            </div>
            <div className="space-y-md">
              <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Basic Information</h3>
              <div className="grid grid-cols-2 gap-md">
                {[
                  { label: "Restaurant Name", key: "name" as const, placeholder: "Dar Zitoun" },
                  { label: "Cuisine Type", key: "cuisine" as const, placeholder: "Algerian" },
                  { label: "Phone Number", key: "phone" as const, placeholder: "+213..." },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-sm font-bold text-on-surface-variant mb-1">{f.label}</label>
                    <input type="text" value={general[f.key]} placeholder={f.placeholder}
                      onChange={(e) => setGeneral((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                  </div>
                ))}
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Address</label>
                  <input type="text" value={general.address} placeholder="12 Rue Didouche Mourad..."
                    onChange={(e) => setGeneral((p) => ({ ...p, address: e.target.value }))}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Custom QR Base URL</label>
                  <input type="text" value={general.qrBaseUrl} placeholder="e.g. https://myrestaurant.com/scan"
                    onChange={(e) => setGeneral((p) => ({ ...p, qrBaseUrl: e.target.value }))}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                  <p className="text-xs text-on-surface-variant mt-1 font-normal">If set, generated QR codes will point to this URL instead of the default app URL. Enter the full path including /scan or similar.</p>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* Hours */}
        {activeTab === "Hours" && (
          <div className="space-y-md">
            <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Opening Hours</h3>
            {DAYS.map((day) => (
              <div key={day} className="flex items-center gap-lg p-md rounded-2xl"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
                <div className="w-32 font-bold text-sm">{day}</div>
                <button
                  onClick={() => setHours((p) => ({ ...p, [day]: { ...p[day], open: !p[day].open } }))}
                  className="w-12 h-6 rounded-full relative transition-colors flex-shrink-0"
                  style={{ backgroundColor: hours[day].open ? "var(--color-primary)" : "var(--color-surface-container-high)" }}>
                  <div className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm"
                    style={{ left: hours[day].open ? "calc(100% - 20px)" : "4px" }} />
                </button>
                {hours[day].open ? (
                  <div className="flex items-center gap-sm flex-1">
                    <input type="time" value={hours[day].from}
                      onChange={(e) => setHours((p) => ({ ...p, [day]: { ...p[day], from: e.target.value } }))}
                      className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm" />
                    <span className="text-on-surface-variant">to</span>
                    <input type="time" value={hours[day].to}
                      onChange={(e) => setHours((p) => ({ ...p, [day]: { ...p[day], to: e.target.value } }))}
                      className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm" />
                  </div>
                ) : (
                  <span className="text-sm font-bold text-on-surface-variant opacity-50">Closed</span>
                )}
              </div>
            ))}
          </div>
        )}



        {/* Notifications */}
        {activeTab === "Notifications" && (
          <div className="space-y-md">
            <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Notification Preferences</h3>
            {[
              { key: "newOrder" as const, label: "New Order Alert", desc: "Receive a notification when a new order arrives" },
              { key: "lowStock" as const, label: "Low Stock Warning", desc: "Alert when a menu item stock drops below 3" },
              { key: "staffLogin" as const, label: "Staff Login Notification", desc: "Get notified when a staff member logs in" },
              { key: "dailySummary" as const, label: "Daily Summary Email", desc: "Receive a daily revenue summary at midnight" },
            ].map((n) => (
              <div key={n.key} className="flex items-center justify-between p-lg rounded-2xl"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
                <div>
                  <p className="font-bold">{n.label}</p>
                  <p className="text-sm text-on-surface-variant">{n.desc}</p>
                </div>
                <button
                  onClick={() => setNotifs((p) => ({ ...p, [n.key]: !p[n.key] }))}
                  className="w-12 h-6 rounded-full relative transition-colors flex-shrink-0 ml-lg"
                  style={{ backgroundColor: notifs[n.key] ? "var(--color-primary)" : "var(--color-surface-container-high)" }}>
                  <div className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm"
                    style={{ left: notifs[n.key] ? "calc(100% - 20px)" : "4px" }} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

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
