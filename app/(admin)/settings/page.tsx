"use client";

import { useState, useEffect } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

const tabs = ["General", "Hours", "Filters", "Notifications"];
const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

interface CustomFilter {
  id: string;
  label: string;
  icon: string;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("General");
  const [toast, setToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [general, setGeneral] = useState({ name: "", phone: "", address: "", cuisine: "", logo: "", coverPhoto: "", kitchenCode: "", waiterCode: "", qrBaseUrl: "" });
  const [hours, setHours] = useState(
    DAYS.reduce((acc, d) => ({ ...acc, [d]: { open: true, from: "10:00", to: "22:00" } }), {} as Record<string, { open: boolean; from: string; to: string }>)
  );
  const [vat, setVat] = useState("19");
  const [serviceCharge, setServiceCharge] = useState("0");
  const [notifs, setNotifs] = useState({ newOrder: true, lowStock: true, staffLogin: false, soundAlerts: true, dailySummary: true });

  // Custom Filters
  const [customFilters, setCustomFilters] = useState<CustomFilter[]>([]);
  const [newFilterLabel, setNewFilterLabel] = useState("");
  const [newFilterIcon, setNewFilterIcon] = useState("");
 
  const { lang } = useLanguage();
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const safeParseHours = (value: unknown) => {
    if (!value || typeof value !== "string") {
      return {} as Record<string, { open: boolean; from: string; to: string }>;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      return {} as Record<string, { open: boolean; from: string; to: string }>;
    }

    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "object" && parsed !== null) {
        return parsed as Record<string, { open: boolean; from: string; to: string }>;
      }
      return {} as Record<string, { open: boolean; from: string; to: string }>;
    } catch {
      try {
        const normalized = trimmed
          .replace(/(['"])?([A-Za-z0-9_]+)\1\s*:/g, '"$2":')
          .replace(/:\s*'([^']*)'/g, ': "$1"');
        const parsed = JSON.parse(normalized);
        if (typeof parsed === "object" && parsed !== null) {
          return parsed as Record<string, { open: boolean; from: string; to: string }>;
        }
      } catch {
        // fall through
      }
      return {} as Record<string, { open: boolean; from: string; to: string }>;
    }
  };

  const loadSettings = async () => {
    try {
      const res = await fetch("/api/admin/settings", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) {
        showToast(t(lang, "failedLoadSettings"));
        return;
      }

      const data = await res.json().catch(() => null);
      if (!data?.restaurant) {
        showToast(t(lang, "failedLoadSettings"));
        return;
      }

      const restaurant = data.restaurant;
      setGeneral({
        name: restaurant.name ?? "",
        phone: restaurant.phone ?? "",
        address: restaurant.address ?? "",
        cuisine: restaurant.cuisine ?? "",
        logo: restaurant.logo ?? "",
        coverPhoto: restaurant.coverPhoto ?? "",
        kitchenCode: restaurant.kitchenCode ?? "",
        waiterCode: restaurant.waiterCode ?? "",
        qrBaseUrl: restaurant.qrBaseUrl ?? "",
      });

      if (restaurant.settings) {
        setVat(String(restaurant.settings.vatRate ?? 19));
        setServiceCharge(String(restaurant.settings.serviceCharge ?? 0));

        const parsedHours = safeParseHours(restaurant.settings.openingHours);
        setHours((prev) => ({ ...prev, ...parsedHours }));

        // Load custom filters
        if (restaurant.settings.customFilters) {
          try {
            const parsed = JSON.parse(restaurant.settings.customFilters);
            if (Array.isArray(parsed)) setCustomFilters(parsed);
          } catch {}
        }

        setNotifs({
          newOrder: restaurant.settings.notifNewOrder ?? true,
          lowStock: restaurant.settings.notifLowStock ?? true,
          staffLogin: restaurant.settings.notifStaffLogin ?? false,
          soundAlerts: restaurant.settings.notifSoundAlerts ?? true,
          dailySummary: restaurant.settings.notifDailySummary ?? true,
        });
      }
    } catch (error) {
      console.error(error);
      showToast(t(lang, "networkError"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [lang]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          name: general.name,
          phone: general.phone,
          address: general.address,
          cuisine: general.cuisine,
          logo: general.logo,
          coverPhoto: general.coverPhoto,
          kitchenCode: general.kitchenCode,
          waiterCode: general.waiterCode,
          qrBaseUrl: general.qrBaseUrl,
          settings: {
            vatRate: parseFloat(vat) || 19,
            serviceCharge: parseFloat(serviceCharge) || 0,
            openingHours: JSON.stringify(hours),
            customFilters: JSON.stringify(customFilters),
            notifNewOrder: notifs.newOrder,
            notifLowStock: notifs.lowStock,
            notifStaffLogin: notifs.staffLogin,
            notifSoundAlerts: notifs.soundAlerts,
            notifDailySummary: notifs.dailySummary,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(t(lang, "saveSuccess"));
        await loadSettings();
      } else {
        showToast(`❌ ${data.error || t(lang, "saveFailed")}`);
      }
    } catch {
      showToast(t(lang, "networkError"));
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
          <h1 className="text-display-sm font-bold text-on-background">{t(lang, "settingsPageTitle")}</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">{t(lang, "settingsPageDescription")}</p>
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
            <div className="grid grid-cols-2 gap-lg border-b border-outline-variant pb-md">
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Restaurant Logo URL</label>
                <div className="flex items-center gap-md">
                  <div className="w-16 h-16 rounded-2xl bg-surface-container border border-outline-variant flex items-center justify-center overflow-hidden flex-shrink-0">
                    {general.logo ? (
                      <img src={general.logo} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-on-surface-variant">restaurant</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={general.logo}
                    placeholder="https://example.com/logo.png"
                    onChange={(e) => setGeneral((p) => ({ ...p, logo: e.target.value }))}
                    className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Cover Photo URL (Hero Background)</label>
                <div className="flex items-center gap-md">
                  <div className="w-24 h-16 rounded-2xl bg-surface-container border border-outline-variant flex items-center justify-center overflow-hidden flex-shrink-0">
                    {general.coverPhoto ? (
                      <img src={general.coverPhoto} alt="Cover" className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-on-surface-variant">image</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={general.coverPhoto}
                    placeholder="https://example.com/cover.jpg"
                    onChange={(e) => setGeneral((p) => ({ ...p, coverPhoto: e.target.value }))}
                    className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-md">
              <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">Basic Information</h3>
              <div className="grid grid-cols-2 gap-md">
                {[
                  { label: t(lang, "restaurantName"), key: "name" as const, placeholder: t(lang, "restaurantNamePlaceholder") },
                  { label: t(lang, "cuisineType"), key: "cuisine" as const, placeholder: t(lang, "cuisineTypePlaceholder") },
                  { label: t(lang, "phoneNumber"), key: "phone" as const, placeholder: t(lang, "phoneNumberPlaceholder") },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-sm font-bold text-on-surface-variant mb-1">{f.label}</label>
                    <input type="text" value={general[f.key]} placeholder={f.placeholder}
                      onChange={(e) => setGeneral((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                  </div>
                ))}
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">{t(lang, "address")}</label>
                  <input type="text" value={general.address} placeholder={t(lang, "addressPlaceholder")}
                    onChange={(e) => setGeneral((p) => ({ ...p, address: e.target.value }))}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">{t(lang, "customQrBaseUrl")}</label>
                  <input type="text" value={general.qrBaseUrl} placeholder={t(lang, "customQrBaseUrlPlaceholder")}
                    onChange={(e) => setGeneral((p) => ({ ...p, qrBaseUrl: e.target.value }))}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                  <p className="text-xs text-on-surface-variant mt-1 font-normal">{t(lang, "qrBaseUrlNote")}</p>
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



        {/* Filters */}
        {activeTab === "Filters" && (
          <div className="space-y-xl">
            <div>
              <h3 className="font-bold text-lg border-b border-outline-variant pb-xs mb-md">Custom Menu Filters</h3>
              <p className="text-sm text-on-surface-variant mb-lg">Create filters/tags that customers can use to filter your menu (e.g. Vegan, Spicy, Halal). You can then assign these filters to individual menu items in the Menu Manager.</p>

              {/* Add New Filter */}
              <div className="flex gap-sm items-end mb-lg p-lg rounded-2xl" style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
                <div className="flex-shrink-0">
                  <label className="block text-xs font-bold text-on-surface-variant mb-1">Icon (emoji)</label>
                  <input
                    type="text"
                    value={newFilterIcon}
                    onChange={(e) => setNewFilterIcon(e.target.value)}
                    placeholder="🌱"
                    maxLength={4}
                    className="w-16 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-center text-lg"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-bold text-on-surface-variant mb-1">Filter Label</label>
                  <input
                    type="text"
                    value={newFilterLabel}
                    onChange={(e) => setNewFilterLabel(e.target.value)}
                    placeholder="e.g. Vegan, Spicy, Halal…"
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (newFilterLabel.trim()) {
                      const id = newFilterLabel.trim().toLowerCase().replace(/\s+/g, "-");
                      if (customFilters.some(f => f.id === id)) {
                        showToast("A filter with this name already exists.");
                        return;
                      }
                      setCustomFilters([...customFilters, { id, label: newFilterLabel.trim(), icon: newFilterIcon.trim() || "🏷️" }]);
                      setNewFilterLabel("");
                      setNewFilterIcon("");
                    }
                  }}
                  className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-xs flex-shrink-0"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>add</span>
                  Add Filter
                </button>
              </div>

              {/* Filters List */}
              <div className="space-y-sm">
                {customFilters.length === 0 && (
                  <div className="text-center py-xl text-on-surface-variant">
                    <span className="material-symbols-outlined mb-sm" style={{ fontSize: "40px", opacity: 0.3 }}>filter_list</span>
                    <p className="text-sm font-bold">No custom filters yet</p>
                    <p className="text-xs mt-1">Add your first filter above to get started.</p>
                  </div>
                )}
                {customFilters.map((filter) => (
                  <div key={filter.id} className="flex items-center justify-between p-md rounded-2xl"
                    style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
                    <div className="flex items-center gap-md">
                      <span className="text-2xl">{filter.icon}</span>
                      <div>
                        <p className="font-bold text-on-surface">{filter.label}</p>
                        <p className="text-xs text-on-surface-variant">ID: {filter.id}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCustomFilters(customFilters.filter(f => f.id !== filter.id))}
                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-red-100 text-on-surface-variant hover:text-error transition-all"
                      title="Delete filter"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Notifications */}
        {activeTab === "Notifications" && (
          <div className="space-y-md">
            <h3 className="font-bold text-lg border-b border-outline-variant pb-xs">{t(lang, "notificationPreferences")}</h3>
            {[
              { key: "newOrder" as const, label: t(lang, "newOrderAlert"), desc: t(lang, "newOrderAlertDesc") },
              { key: "lowStock" as const, label: t(lang, "lowStockWarning"), desc: t(lang, "lowStockWarningDesc") },
              { key: "staffLogin" as const, label: t(lang, "staffLoginNotification"), desc: t(lang, "staffLoginNotificationDesc") },
              { key: "soundAlerts" as const, label: t(lang, "soundAlerts"), desc: t(lang, "soundAlertsDesc") },
              { key: "dailySummary" as const, label: t(lang, "dailySummaryEmail"), desc: t(lang, "dailySummaryEmailDesc") },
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
