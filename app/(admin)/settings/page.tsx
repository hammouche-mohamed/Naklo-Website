"use client";

import { useState } from "react";

const tabs = ["General", "Hours", "Taxes & Fees", "Notifications"];

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("General");
  const [toast, setToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // General tab state
  const [general, setGeneral] = useState({ name: "Dar Zitoun", phone: "+213 (0) 21 00 00 00", address: "12 Rue Didouche Mourad, Algiers, Algeria", cuisine: "Algerian" });

  // Hours tab state
  const [hours, setHours] = useState(
    DAYS.reduce((acc, d) => ({ ...acc, [d]: { open: true, from: "10:00", to: "22:00" } }), {} as Record<string, { open: boolean; from: string; to: string }>)
  );

  // Taxes tab state
  const [vat, setVat] = useState("19");
  const [serviceCharge, setServiceCharge] = useState("0");

  // Notifications tab state
  const [notifs, setNotifs] = useState({ newOrder: true, lowStock: true, staffLogin: false, dailySummary: true });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const handleSave = async () => {
    setIsSaving(true);
    await new Promise((r) => setTimeout(r, 900));
    setIsSaving(false);
    showToast("✅ Settings saved successfully!");
  };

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

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-sm">

        {/* ── General ── */}
        {activeTab === "General" && (
          <div className="space-y-xl">
            <div className="flex items-center gap-lg">
              <div className="w-24 h-24 rounded-3xl bg-surface-container border-2 border-dashed border-outline-variant flex items-center justify-center flex-shrink-0 relative overflow-hidden group cursor-pointer hover:border-primary transition-colors"
                onClick={() => showToast("File picker would open here")}>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:scale-110 transition-transform">add_photo_alternate</span>
              </div>
              <div>
                <h3 className="font-bold text-lg">Restaurant Logo</h3>
                <p className="text-sm text-on-surface-variant mt-1 mb-3">Upload your restaurant logo. Max 2MB, JPG or PNG.</p>
                <button
                  onClick={() => showToast("File picker would open here")}
                  className="px-md py-xs rounded-lg font-bold bg-surface-container-high border border-outline-variant text-sm hover:bg-surface-container transition-colors">
                  Choose File
                </button>
              </div>
            </div>
            <div className="space-y-md">
              <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Basic Information</h3>
              <div className="grid grid-cols-2 gap-md">
                {[
                  { label: "Restaurant Name", key: "name" as const, placeholder: "Dar Zitoun", col: 1 },
                  { label: "Cuisine Type",    key: "cuisine" as const, placeholder: "Algerian", col: 1 },
                  { label: "Phone Number",    key: "phone" as const, placeholder: "+213...", col: 1 },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-sm font-bold text-on-surface-variant mb-1">{f.label}</label>
                    <input type="text" value={general[f.key]}
                      onChange={(e) => setGeneral((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                  </div>
                ))}
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Address</label>
                  <input type="text" value={general.address}
                    onChange={(e) => setGeneral((p) => ({ ...p, address: e.target.value }))}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Hours ── */}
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

        {/* ── Taxes & Fees ── */}
        {activeTab === "Taxes & Fees" && (
          <div className="space-y-xl">
            <div className="space-y-md">
              <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Tax Rates</h3>
              {[
                { label: "Default VAT (%)", hint: "Applied to all menu items automatically.", val: vat, set: setVat },
                { label: "Service Charge (%)", hint: "Optional additional charge on the total.", val: serviceCharge, set: setServiceCharge },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">{f.label}</label>
                  <div className="relative w-1/3">
                    <input type="number" min="0" max="100" value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full p-sm pr-xl rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                    <span className="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">%</span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">{f.hint}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Notifications ── */}
        {activeTab === "Notifications" && (
          <div className="space-y-md">
            <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Notification Preferences</h3>
            {[
              { key: "newOrder" as const,    label: "New Order Alert",         desc: "Receive a notification when a new order arrives" },
              { key: "lowStock" as const,    label: "Low Stock Warning",       desc: "Alert when a menu item stock drops below 3" },
              { key: "staffLogin" as const,  label: "Staff Login Notification",desc: "Get notified when a staff member logs in" },
              { key: "dailySummary" as const,label: "Daily Summary Email",     desc: "Receive a daily revenue summary at midnight" },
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
