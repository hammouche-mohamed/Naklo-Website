"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Role = "customer" | "restaurant" | "admin";

const roles: { id: Role; label: string; icon: string; desc: string }[] = [
  { id: "customer",   label: "Customer",    icon: "restaurant_menu",      desc: "Browse menus & place orders" },
  { id: "restaurant", label: "Restaurant",  icon: "storefront",           desc: "Manage your restaurant" },
  { id: "admin",      label: "App Admin",   icon: "admin_panel_settings", desc: "Naklo platform management" },
];

export default function SignupPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role>("restaurant");
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({
    name: "",
    email: "",
    restaurantName: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((p) => { const n = { ...p }; delete n[k]; return n; });
  };

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Full name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "Invalid email address";
    if (selectedRole === "restaurant" && !form.restaurantName.trim()) e.restaurantName = "Restaurant name is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Record<string, string> = {};
    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 8) e.password = "Password must be at least 8 characters";
    if (form.password !== form.confirmPassword) e.confirmPassword = "Passwords do not match";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (validateStep1()) setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) return;
    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setIsLoading(false);
    setSuccess(true);
    await new Promise((r) => setTimeout(r, 1800));
    const route = selectedRole === "customer" ? "/menu" : selectedRole === "admin" ? "/admin-panel" : "/dashboard";
    router.push(route);
  };

  const Field = ({
    id, label, type = "text", value, onChange, placeholder, error, icon,
    rightEl,
  }: {
    id: string; label: string; type?: string; value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    placeholder: string; error?: string; icon: string; rightEl?: React.ReactNode;
  }) => (
    <div>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-widest block mb-xs"
        style={{ color: "var(--color-on-surface-variant)" }}>
        {label}
      </label>
      <div className="relative">
        <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ fontSize: "18px", color: "var(--color-on-surface-variant)" }}>{icon}</span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full rounded-xl focus:outline-none text-body-md transition-all"
          style={{
            padding: rightEl ? "12px 44px" : "12px 16px 12px 44px",
            paddingLeft: "44px",
            paddingRight: rightEl ? "44px" : "16px",
            backgroundColor: "var(--color-surface-container-low)",
            border: `1.5px solid ${error ? "var(--color-error)" : "var(--color-outline-variant)"}`,
            color: "var(--color-on-surface)",
          }}
        />
        {rightEl && <div className="absolute right-md top-1/2 -translate-y-1/2">{rightEl}</div>}
      </div>
      {error && (
        <p className="text-xs mt-xs flex items-center gap-xs" style={{ color: "var(--color-error)" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>error</span>
          {error}
        </p>
      )}
    </div>
  );

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center font-body-md" style={{ backgroundColor: "var(--color-background)" }}>
        <div className="text-center animate-fade-up">
          <div className="w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-xl"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "48px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
          </div>
          <h2 className="font-display-lg text-3xl font-bold mb-sm" style={{ color: "var(--color-on-background)" }}>Account created!</h2>
          <p className="text-on-surface-variant">Taking you to your dashboard…</p>
          <div className="mt-lg flex justify-center">
            <span className="material-symbols-outlined animate-spin" style={{ fontSize: "24px", color: "var(--color-primary)" }}>progress_activity</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex font-body-md" style={{ backgroundColor: "var(--color-background)" }}>

      {/* ── Left hero panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-[45%] relative overflow-hidden p-12 text-white"
        style={{ background: "linear-gradient(160deg, #7c2e00 0%, var(--color-primary) 50%, var(--color-secondary) 100%)" }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: "var(--color-secondary-container)" }} />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-sm">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/20 backdrop-blur-sm">
            <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <span className="font-display-lg text-2xl font-bold tracking-tight">Naklo</span>
        </div>

        {/* What you get */}
        <div className="relative z-10">
          <h2 className="font-display-lg text-4xl font-black leading-tight mb-md">
            Start your<br />free trial today.
          </h2>
          <p className="opacity-80 leading-relaxed text-base max-w-[380px] mb-xl">
            Set up your digital restaurant in under 5 minutes. No credit card required.
          </p>
          <div className="space-y-md">
            {[
              { icon: "nfc", text: "NFC menus live in minutes" },
              { icon: "skillet", text: "Kitchen display out of the box" },
              { icon: "monitoring", text: "Real-time analytics dashboard" },
              { icon: "qr_code_2", text: "Printable QR codes for every table" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-md">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>{item.icon}</span>
                </div>
                <span className="font-bold">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs opacity-60 font-bold uppercase tracking-wider">
          © 2026 Naklo Food Tech
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-md py-xl overflow-y-auto">
        <div className="w-full max-w-[460px]">

          {/* Mobile logo */}
          <div className="flex items-center gap-sm mb-xl lg:hidden">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
            </div>
            <span className="font-display-lg text-2xl font-bold tracking-tight" style={{ color: "var(--color-primary)" }}>Naklo</span>
          </div>

          {/* Steps indicator */}
          <div className="flex items-center gap-sm mb-xl">
            {[1, 2].map((s) => (
              <div key={s} className="flex items-center gap-sm">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all"
                  style={step >= s ? {
                    background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                    color: "white",
                  } : {
                    backgroundColor: "var(--color-surface-container)",
                    color: "var(--color-on-surface-variant)",
                  }}>
                  {step > s ? <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>check</span> : s}
                </div>
                <span className="text-xs font-bold" style={{ color: step >= s ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}>
                  {s === 1 ? "Your Info" : "Set Password"}
                </span>
                {s < 2 && <div className="w-12 h-px mx-xs" style={{ backgroundColor: step > s ? "var(--color-primary)" : "var(--color-outline-variant)" }} />}
              </div>
            ))}
          </div>

          <h1 className="font-display-lg text-3xl font-bold mb-xs" style={{ color: "var(--color-on-background)" }}>
            {step === 1 ? "Create your account" : "Set your password"}
          </h1>
          <p className="text-sm mb-xl" style={{ color: "var(--color-on-surface-variant)" }}>
            {step === 1 ? "Tell us who you are and we'll set you up." : "Choose a strong password to protect your account."}
          </p>

          {step === 1 ? (
            <div className="space-y-md">
              {/* Role Selector */}
              <div className="mb-md">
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

              <Field id="name" label="Full Name" value={form.name} onChange={set("name")} placeholder="Ahmed Bouazza" error={errors.name} icon="person" />
              <Field id="email" label="Email Address" type="email" value={form.email} onChange={set("email")} placeholder="ahmed@darzitoun.dz" error={errors.email} icon="mail" />

              {selectedRole === "restaurant" && (
                <Field id="restaurantName" label="Restaurant Name" value={form.restaurantName} onChange={set("restaurantName")} placeholder="Dar Zitoun" error={errors.restaurantName} icon="storefront" />
              )}

              <button
                type="button"
                onClick={handleNext}
                className="w-full rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 mt-md"
                style={{
                  padding: "14px 24px",
                  background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                  fontSize: "15px",
                }}
              >
                Continue
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-md">
              <Field
                id="password"
                label="Password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={set("password")}
                placeholder="Min. 8 characters"
                error={errors.password}
                icon="lock"
                rightEl={
                  <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ color: "var(--color-on-surface-variant)" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>{showPassword ? "visibility_off" : "visibility"}</span>
                  </button>
                }
              />

              <Field
                id="confirmPassword"
                label="Confirm Password"
                type={showConfirm ? "text" : "password"}
                value={form.confirmPassword}
                onChange={set("confirmPassword")}
                placeholder="Re-enter your password"
                error={errors.confirmPassword}
                icon="lock_reset"
                rightEl={
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ color: "var(--color-on-surface-variant)" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>{showConfirm ? "visibility_off" : "visibility"}</span>
                  </button>
                }
              />

              {/* Password strength indicator */}
              {form.password && (
                <div>
                  <div className="flex gap-xs mt-xs">
                    {[1, 2, 3, 4].map((i) => {
                      const strength = Math.min(4, [/[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/, /.{8,}/].filter((r) => r.test(form.password)).length);
                      const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
                      return (
                        <div key={i} className="flex-1 h-1 rounded-full transition-all" style={{
                          backgroundColor: i <= strength ? colors[strength - 1] : "var(--color-surface-container)",
                        }} />
                      );
                    })}
                  </div>
                  <p className="text-xs mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
                    Use uppercase, numbers, and symbols for a stronger password.
                  </p>
                </div>
              )}

              <div className="flex items-start gap-sm py-sm">
                <span className="text-xs mt-[2px]" style={{ color: "var(--color-on-surface-variant)" }}>
                  By creating an account, you agree to Naklo&apos;s{" "}
                  <a href="#" className="font-bold hover:underline" style={{ color: "var(--color-primary)" }}>Terms of Service</a>
                  {" "}and{" "}
                  <a href="#" className="font-bold hover:underline" style={{ color: "var(--color-primary)" }}>Privacy Policy</a>.
                </span>
              </div>

              <div className="flex gap-sm">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-none w-12 h-12 rounded-xl flex items-center justify-center transition-all hover:bg-surface-container-high border"
                  style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>arrow_back</span>
                </button>
                <button
                  id="create-account-btn"
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 rounded-xl font-bold text-white flex items-center justify-center gap-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
                  style={{
                    padding: "14px 24px",
                    background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                    fontSize: "15px",
                  }}
                >
                  {isLoading ? (
                    <>
                      <span className="material-symbols-outlined animate-spin" style={{ fontSize: "18px" }}>progress_activity</span>
                      Creating account…
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>person_add</span>
                      Create Account
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Divider */}
          <div className="flex items-center gap-md my-xl">
            <div className="flex-1 h-px" style={{ backgroundColor: "var(--color-outline-variant)" }} />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)" }}>or</span>
            <div className="flex-1 h-px" style={{ backgroundColor: "var(--color-outline-variant)" }} />
          </div>

          <p className="text-center text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
            Already have an account?{" "}
            <Link href="/login" className="font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
              Sign in
            </Link>
          </p>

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
