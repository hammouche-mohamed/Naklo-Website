"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const roles = [
  {
    id: "ADMIN",
    title: "Admin",
    description: "Access the restaurant dashboard and admin tools",
    icon: "shield",
    color: "#7c3aed",
  },
  {
    id: "KITCHEN",
    title: "Kitchen Staff",
    description: "View and manage incoming orders in real-time",
    icon: "skillet",
    color: "#fea520",
  },
  {
    id: "WAITER",
    title: "Waiter Staff",
    description: "Manage tables, take orders, and handle payments",
    icon: "room_service",
    color: "#16a34a",
  },
  {
    id: "CLIENT",
    title: "Client",
    description: "Browse the menu and place orders from the customer view",
    icon: "restaurant_menu",
    color: "#0ea5e9",
  },
];

export default function SelectRolePage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffCode, setStaffCode] = useState("");
  const [staffError, setStaffError] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "error" | "info" } | null>(null);
  const [showClientModal, setShowClientModal] = useState(false);
  const [testTableId, setTestTableId] = useState<string | null>("cmr95v6tc001h5ythi5sgzgkk");

  const showToast = (msg: string, type: "error" | "info" = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleRoleSelect = async (roleId: string) => {
    // If admin role, show password modal instead
    if (roleId === "ADMIN") {
      setSelectedRole(roleId);
      setShowAdminModal(true);
      setAdminPassword("");
      setAdminError("");
      return;
    }

    if (roleId === "CLIENT") {
      setShowClientModal(true);
      try {
        const res = await fetch("/api/auth/test-table");
        if (res.ok) {
          const data = await res.json();
          setTestTableId(data.tableId);
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    setSelectedRole(roleId);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/select-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleId }),
      });

      const data = await res.json();
      if (res.ok) {
        router.push(data.redirect || "/dashboard");
      } else if (data.codeRequired) {
        setShowStaffModal(true);
        setStaffCode("");
        setStaffError("");
        setIsLoading(false);
      } else {
        showToast(data.error || "Failed to select role");
        setIsLoading(false);
        setSelectedRole(null);
      }
    } catch (err) {
      showToast("An error occurred");
      setIsLoading(false);
      setSelectedRole(null);
    }
  };

  const handleAdminPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/select-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "ADMIN", adminPassword }),
      });

      const data = await res.json();
      if (res.ok) {
        router.push(data.redirect || "/dashboard");
      } else {
        setAdminError(data.error || "Invalid admin password");
        setIsLoading(false);
      }
    } catch (err) {
      setAdminError("An error occurred");
      setIsLoading(false);
    }
  };

  const handleStaffCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/select-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selectedRole, staffCode }),
      });

      const data = await res.json();
      if (res.ok) {
        router.push(data.redirect || "/dashboard");
      } else {
        setStaffError(data.error || "Invalid access code");
        setIsLoading(false);
      }
    } catch (err) {
      setStaffError("An error occurred");
      setIsLoading(false);
    }
  };

  const closeAdminModal = () => {
    setShowAdminModal(false);
    setSelectedRole(null);
    setAdminPassword("");
    setAdminError("");
  };

  const closeStaffModal = () => {
    setShowStaffModal(false);
    setSelectedRole(null);
    setStaffCode("");
    setStaffError("");
  };

  return (
    <div className="min-h-screen bg-background font-body-md text-on-background flex items-center justify-center px-xl">
      <div className="w-full max-w-[600px]">
        {/* Header */}
        <div className="text-center mb-xl">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-lg">
            <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>
              person
            </span>
          </div>
          <h1 className="font-display-lg text-3xl font-bold mb-sm">Select Your Role</h1>
          <p className="text-on-surface-variant">
            Choose how you want to access the system today
          </p>
        </div>

        {/* Role Cards */}
        <div className="space-y-md">
          {roles.map((role) => (
            <button
              key={role.id}
              onClick={() => !isLoading && handleRoleSelect(role.id)}
              disabled={isLoading}
              className={`w-full p-xl rounded-2xl border transition-all text-left group relative overflow-hidden ${
                selectedRole === role.id
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant bg-surface-container-lowest hover:border-primary/50"
              } ${isLoading ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
            >
              <div className="flex items-start gap-md relative z-10">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${role.color}20` }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: "24px", color: role.color, fontVariationSettings: "'FILL' 1" }}
                  >
                    {role.icon}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="font-display-lg text-xl font-bold mb-xs">{role.title}</h3>
                  <p className="text-sm text-on-surface-variant">{role.description}</p>
                </div>
                {isLoading && selectedRole === role.id && (
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: "20px" }}>
                    progress_activity
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Back to Login */}
        <div className="mt-xl text-center">
          <Link href="/login" className="text-sm font-bold hover:underline" style={{ color: "var(--color-on-surface-variant)" }}>
            ← Back to login
          </Link>
        </div>
      </div>

      {/* Admin Password Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-[420px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md font-bold">Admin Access</h2>
              <button onClick={closeAdminModal} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <form onSubmit={handleAdminPasswordSubmit} className="space-y-md">
              <p className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>Enter the admin password to access the admin dashboard.</p>
              
              <div>
                <label className="text-xs font-bold uppercase tracking-widest block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl focus:outline-none text-body-md transition-all"
                  style={{
                    padding: "12px 16px",
                    backgroundColor: "var(--color-surface-container-low)",
                    border: `1.5px solid ${adminError ? "var(--color-error)" : "var(--color-outline-variant)"}`,
                    color: "var(--color-on-surface)",
                  }}
                  autoFocus
                />
              </div>

              {adminError && (
                <div className="flex items-center gap-sm px-md py-sm rounded-xl text-sm font-bold"
                  style={{ backgroundColor: "rgba(186,26,26,0.08)", color: "var(--color-error)", border: "1px solid rgba(186,26,26,0.2)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>error</span>
                  {adminError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !adminPassword.trim()}
                className="w-full mt-md rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
                style={{
                  padding: "12px 24px",
                  background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                }}
              >
                {isLoading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin" style={{ fontSize: "16px" }}>progress_activity</span>
                    Verifying...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>shield</span>
                    Access Admin
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Staff Password Modal */}
      {showStaffModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-[420px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md font-bold">
                {selectedRole === "KITCHEN" ? "Kitchen Staff" : "Waiter Staff"} Access
              </h2>
              <button onClick={closeStaffModal} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <form onSubmit={handleStaffCodeSubmit} className="space-y-md">
              <p className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
                Enter the {selectedRole === "KITCHEN" ? "kitchen" : "waiter"} access code configured by your admin to continue.
              </p>
              
              <div>
                <label className="text-xs font-bold uppercase tracking-widest block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>
                  Access Code
                </label>
                <input
                  type="text"
                  required
                  value={staffCode}
                  onChange={(e) => setStaffCode(e.target.value)}
                  placeholder={selectedRole === "KITCHEN" ? "e.g. KITCHEN-XYZ" : "e.g. WAITER-XYZ"}
                  className="w-full rounded-xl focus:outline-none text-body-md transition-all font-mono tracking-wider"
                  style={{
                    padding: "12px 16px",
                    backgroundColor: "var(--color-surface-container-low)",
                    border: `1.5px solid ${staffError ? "var(--color-error)" : "var(--color-outline-variant)"}`,
                    color: "var(--color-on-surface)",
                  }}
                  autoFocus
                />
              </div>

              {staffError && (
                <div className="flex items-center gap-sm px-md py-sm rounded-xl text-sm font-bold"
                  style={{ backgroundColor: "rgba(186,26,26,0.08)", color: "var(--color-error)", border: "1px solid rgba(186,26,26,0.2)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>error</span>
                  {staffError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !staffCode.trim()}
                className="w-full mt-md rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
                style={{
                  padding: "12px 24px",
                  background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                }}
              >
                {isLoading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin" style={{ fontSize: "16px" }}>progress_activity</span>
                    Verifying...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>key</span>
                    Verify Code
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {showClientModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-[480px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up bg-background border border-outline-variant">
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md font-bold text-on-surface">Client Test Mode</h2>
              <button onClick={() => setShowClientModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant">
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <div className="space-y-md">
              <p className="text-sm text-on-surface-variant">
                Choose which client flow you want to simulate and test:
              </p>

              <div className="flex flex-col gap-sm pt-xs">
                {/* Takeaway Link Button */}
                <Link
                  href="/scan/takeaway?r=dar-zitoun"
                  className="w-full p-md rounded-2xl border border-outline-variant bg-surface-container-low hover:border-primary/50 hover:bg-primary/5 transition-all text-left flex items-start gap-md group"
                >
                  <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>shopping_bag</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-on-surface text-base group-hover:text-primary transition-colors">Social Media Link (Takeaway)</h4>
                    <p className="text-xs text-on-surface-variant mt-xs">Simulates opening the link from social media. Clients must enter Name and Phone number at checkout.</p>
                  </div>
                </Link>

                {/* Table Dine-In Link Button */}
                {testTableId ? (
                  <Link
                    href={`/scan/${testTableId}?client=1`}
                    className="w-full p-md rounded-2xl border border-outline-variant bg-surface-container-low hover:border-primary/50 hover:bg-primary/5 transition-all text-left flex items-start gap-md group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-green-500/10 text-green-600 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>table_restaurant</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-on-surface text-base group-hover:text-primary transition-colors">Table QR Scan (Dine-In)</h4>
                      <p className="text-xs text-on-surface-variant mt-xs">Simulates scanning Table 1 inside the store. Clients are tracked by Table ID and do not enter personal details.</p>
                    </div>
                  </Link>
                ) : (
                  <div className="w-full p-md rounded-2xl border border-outline-variant bg-surface-container/50 opacity-60 text-left flex items-start gap-md cursor-not-allowed">
                    <div className="w-10 h-10 rounded-xl bg-slate-500/10 text-slate-500 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined animate-spin" style={{ fontSize: "18px" }}>progress_activity</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-on-surface text-base">Loading Table Info...</h4>
                      <p className="text-xs text-on-surface-variant mt-xs">Locating a test table from the database.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] animate-fade-up">
          <div
            className="flex items-center gap-md px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white min-w-[280px]"
            style={{ background: toast.type === "error" ? "linear-gradient(135deg, #ba1a1a, #93000a)" : "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
          >
            <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>
              {toast.type === "error" ? "error" : "info"}
            </span>
            <span className="flex-1">{toast.msg}</span>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 transition-opacity">
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>close</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}