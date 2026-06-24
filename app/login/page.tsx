"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Role = "customer" | "restaurant" | "admin";

const roles: { id: Role; label: string; icon: string; desc: string; route: string }[] = [
  { id: "customer",   label: "Customer",    icon: "restaurant_menu", desc: "Browse menus & order",        route: "/menu" },
  { id: "restaurant", label: "Restaurant",  icon: "storefront",      desc: "Manage your restaurant",      route: "/dashboard" },
  { id: "admin",      label: "App Admin",   icon: "admin_panel_settings", desc: "Naklo platform admin",  route: "/admin-panel" },
];

export default function LoginPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role>("restaurant");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }
    setError("");
    setIsLoading(true);
    // Simulate network request
    await new Promise((r) => setTimeout(r, 1000));
    setIsLoading(false);
    const route = roles.find((r) => r.id === selectedRole)?.route ?? "/dashboard";
    router.push(route);
  };

  return (
    <div className="min-h-screen flex font-body-md" style={{ backgroundColor: "var(--color-background)" }}>

      {/* ── Left hero panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-[45%] relative overflow-hidden p-12 text-white"
        style={{ background: "linear-gradient(160deg, var(--color-primary) 0%, #6b1f00 60%, var(--color-secondary) 100%)" }}>
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: "var(--color-secondary-container)" }} />
        <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full opacity-10 blur-2xl bg-white" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-sm">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/20 backdrop-blur-sm">
            <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <span className="font-display-lg text-2xl font-bold tracking-tight">Naklo</span>
        </div>

        {/* Main copy */}
        <div className="relative z-10">
          <div className="inline-flex items-center gap-xs px-sm py-xs rounded-full mb-lg text-xs font-bold uppercase tracking-widest"
            style={{ backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
            <span className="flex h-2 w-2 rounded-full bg-green-400 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            </span>
            Live Platform
          </div>
          <h2 className="font-display-lg text-4xl font-black leading-tight mb-md">
            The OS for<br />modern dining.
          </h2>
          <p className="opacity-80 leading-relaxed text-base max-w-sm">
            NFC menus, kitchen displays, and admin dashboards — all talking to each other in real time.
          </p>

          {/* Stats */}
          <div className="mt-xl grid grid-cols-3 gap-md">
            {[
              { val: "500+", label: "Restaurants" },
              { val: "99.9%", label: "Uptime" },
              { val: "4.8★", label: "Rating" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl p-md text-center" style={{ backgroundColor: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)" }}>
                <p className="font-display-lg text-2xl font-black">{s.val}</p>
                <p className="text-xs opacity-70 mt-xs font-bold uppercase tracking-wider">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Testimonial */}
        <div className="relative z-10 rounded-2xl p-lg" style={{ backgroundColor: "rgba(255,255,255,0.1)", backdropFilter: "blur(12px)" }}>
          <span className="material-symbols-outlined opacity-50 mb-sm" style={{ fontSize: "20px" }}>format_quote</span>
          <p className="italic text-sm opacity-90 leading-relaxed">
            &ldquo;Naklo cut our order errors by 90%. Our kitchen is finally stress-free.&rdquo;
          </p>
          <p className="text-xs opacity-60 mt-sm font-bold uppercase tracking-wider">— Karim B., Dar Zitoun Algiers</p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-md py-xl" style={{ backgroundColor: "var(--color-background)" }}>
        <div className="w-full max-w-[440px]">

          {/* Mobile logo */}
          <div className="flex items-center gap-sm mb-xl lg:hidden">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
            </div>
            <span className="font-display-lg text-2xl font-bold tracking-tight" style={{ color: "var(--color-primary)" }}>Naklo</span>
          </div>

          <h1 className="font-display-lg text-3xl font-bold mb-xs" style={{ color: "var(--color-on-background)" }}>
            Welcome back
          </h1>
          <p className="text-sm mb-xl" style={{ color: "var(--color-on-surface-variant)" }}>
            Sign in to continue to your dashboard.
          </p>

          {/* Role Selector */}
          <div className="mb-xl">
            <p className="text-xs font-bold uppercase tracking-widest mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>I am a…</p>
            <div className="grid grid-cols-3 gap-sm">
              {roles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRole(role.id)}
                  className="flex flex-col items-center gap-xs p-md rounded-2xl border-2 transition-all text-center"
                  style={selectedRole === role.id ? {
                    borderColor: "var(--color-primary)",
                    backgroundColor: "rgba(158,61,0,0.06)",
                    color: "var(--color-primary)",
                  } : {
                    borderColor: "var(--color-outline-variant)",
                    backgroundColor: "var(--color-surface-container-lowest)",
                    color: "var(--color-on-surface-variant)",
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "24px", fontVariationSettings: "'FILL' 1" }}>{role.icon}</span>
                  <span className="text-xs font-bold">{role.label}</span>
                  <span className="text-[10px] opacity-70 leading-tight">{role.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSignIn} className="space-y-md">
            {/* Email */}
            <div>
              <label className="text-xs font-bold uppercase tracking-widest block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>
                Email
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ fontSize: "18px", color: "var(--color-on-surface-variant)" }}>mail</span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@restaurant.dz"
                  className="w-full rounded-xl focus:outline-none text-body-md transition-all"
                  style={{
                    padding: "12px 16px 12px 44px",
                    backgroundColor: "var(--color-surface-container-low)",
                    border: `1.5px solid ${error && !email ? "var(--color-error)" : "var(--color-outline-variant)"}`,
                    color: "var(--color-on-surface)",
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex justify-between items-center mb-xs">
                <label className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-on-surface-variant)" }}>
                  Password
                </label>
                <button type="button" className="text-xs font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ fontSize: "18px", color: "var(--color-on-surface-variant)" }}>lock</span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl focus:outline-none text-body-md transition-all"
                  style={{
                    padding: "12px 44px 12px 44px",
                    backgroundColor: "var(--color-surface-container-low)",
                    border: `1.5px solid ${error && !password ? "var(--color-error)" : "var(--color-outline-variant)"}`,
                    color: "var(--color-on-surface)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-md top-1/2 -translate-y-1/2"
                  style={{ color: "var(--color-on-surface-variant)" }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                    {showPassword ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-sm px-md py-sm rounded-xl text-sm font-bold"
                style={{ backgroundColor: "rgba(186,26,26,0.08)", color: "var(--color-error)", border: "1px solid rgba(186,26,26,0.2)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>error</span>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              id="signin-btn"
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
              style={{
                padding: "14px 24px",
                background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                fontSize: "15px",
              }}
            >
              {isLoading ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: "18px" }}>progress_activity</span>
                  Signing in…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>login</span>
                  Sign In as {roles.find((r) => r.id === selectedRole)?.label}
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-md my-xl">
            <div className="flex-1 h-px" style={{ backgroundColor: "var(--color-outline-variant)" }} />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)" }}>or</span>
            <div className="flex-1 h-px" style={{ backgroundColor: "var(--color-outline-variant)" }} />
          </div>

          {/* Signup link */}
          <p className="text-center text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
              Create one for free
            </Link>
          </p>

          {/* Back to home */}
          <div className="mt-xl text-center">
            <Link href="/" className="text-xs font-bold hover:underline flex items-center gap-xs justify-center"
              style={{ color: "var(--color-on-surface-variant)", opacity: 0.5 }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>arrow_back</span>
              Back to Naklo.dz
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
