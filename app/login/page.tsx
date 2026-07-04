"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [tempPassword, setTempPassword] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        setIsLoading(false);
        return;
      }

      router.push(data.redirect || "/dashboard");
    } catch (err) {
      setError("An error occurred during login.");
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;

    setForgotLoading(true);
    setForgotMessage("");
    setTempPassword("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (res.ok) {
        setForgotMessage(data.message);
        if (data.tempPassword) {
          setTempPassword(data.tempPassword);
        }
      } else {
        setForgotMessage(data.error || "An error occurred");
      }
    } catch (err) {
      setForgotMessage("An error occurred");
    } finally {
      setForgotLoading(false);
    }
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
          <h2 className="font-display-lg text-4xl font-black leading-tight mb-md">
            The OS for<br />modern dining.
          </h2>
          <p className="opacity-80 leading-relaxed text-base max-w-[380px]">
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
                <button type="button" onClick={() => setShowForgotModal(true)} className="text-xs font-bold hover:underline cursor-pointer" style={{ color: "var(--color-primary)" }}>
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
                  className="absolute right-md top-1/2 -translate-y-1/2 cursor-pointer"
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
              className="w-full rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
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
                  Sign In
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
            <Link href="/contact" className="font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
              Contact Naklo to get access
            </Link>
          </p>

          {/* Back to home */}
          <div className="mt-xl text-center">
            <Link href="/" className="text-xs font-bold hover:underline flex items-center gap-xs justify-center"
              style={{ color: "var(--color-on-surface-variant)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>arrow_back</span>
              Back to Naklo.dz
            </Link>
          </div>
        </div>
      </div>

      {/* ── Forgot Password Modal ── */}
      {showForgotModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[450px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up flex flex-col" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md font-bold">Forgot Password</h2>
              <button onClick={() => {
                setShowForgotModal(false);
                setForgotMessage("");
                setTempPassword("");
              }} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <form onSubmit={handleForgotPassword} className="space-y-md">
              <p className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>Enter your email and we will reset your password.</p>
              
              <div>
                <label className="text-xs font-bold uppercase tracking-widest block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@restaurant.dz"
                  className="w-full rounded-xl focus:outline-none text-body-md transition-all"
                  style={{
                    padding: "12px 16px",
                    backgroundColor: "var(--color-surface-container-low)",
                    border: "1.5px solid var(--color-outline-variant)",
                    color: "var(--color-on-surface)",
                  }}
                />
              </div>

              {forgotMessage && (
                <div className="p-sm rounded-xl text-sm mt-md" style={{ backgroundColor: "rgba(22,163,74,0.1)", color: "#16a34a" }}>
                  {forgotMessage}
                </div>
              )}

              {tempPassword && (
                <div className="p-md rounded-xl text-center mt-md" style={{ backgroundColor: "var(--color-surface-container-low)", border: "1px solid var(--color-outline-variant)" }}>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: "var(--color-on-surface-variant)" }}>Temporary Password:</p>
                  <p className="font-price-display font-black text-2xl tracking-widest">{tempPassword}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={forgotLoading || !!tempPassword}
                className="w-full mt-md rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
                style={{
                  padding: "12px 24px",
                  background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                }}
              >
                {forgotLoading ? "Resetting..." : tempPassword ? "Done" : "Reset Password"}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
