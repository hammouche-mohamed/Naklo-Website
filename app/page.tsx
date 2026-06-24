import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Naklo Food Tech — The Future of Dining",
  description: "NFC Menus, Kitchen Display Systems, and Waitstaff POS all in one ecosystem.",
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background font-body-md text-on-background selection:bg-primary selection:text-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 w-full z-50 flex items-center justify-between px-xl h-20 bg-background/80 backdrop-blur-lg border-b border-outline-variant">
        <div className="flex items-center gap-sm">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary to-primary-container">
            <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <span className="font-display-lg text-2xl font-bold text-primary tracking-tight">Naklo</span>
        </div>
        <div className="hidden md:flex items-center gap-xl font-bold text-on-surface-variant text-sm">
          <a href="#features" className="hover:text-primary transition-colors">Features</a>
          <a href="#ecosystem" className="hover:text-primary transition-colors">Ecosystem</a>
          <a href="#pricing" className="hover:text-primary transition-colors">Pricing</a>
        </div>
        <div className="flex items-center gap-md">
          <Link href="/login" className="font-bold text-sm hover:text-primary transition-colors">Log in</Link>
          <Link href="/signup"
            className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-xs"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            Get Started
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-28 pb-20 px-xl overflow-hidden flex flex-col items-center justify-center text-center">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[80%] rounded-full opacity-20 blur-[100px] pointer-events-none" style={{ background: "radial-gradient(circle, var(--color-primary), transparent)" }} />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[60%] rounded-full opacity-10 blur-[80px] pointer-events-none" style={{ background: "radial-gradient(circle, var(--color-secondary), transparent)" }} />

        <div className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-container-low border border-outline-variant mb-lg animate-fade-up">
          <span className="flex h-2 w-2 rounded-full bg-green-500 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
          </span>
          <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Naklo v2.0 is Live</span>
        </div>

        <h1 className="font-display-lg text-6xl md:text-8xl font-black tracking-tighter max-w-5xl leading-[1.1] mb-lg animate-fade-up" style={{ animationDelay: "100ms" }}>
          The complete OS for <br />
          <span className="text-transparent bg-clip-text" style={{ backgroundImage: "linear-gradient(135deg, var(--color-primary), var(--color-secondary))" }}>
            modern dining.
          </span>
        </h1>

        <p className="text-xl md:text-2xl text-on-surface-variant max-w-3xl mb-xl font-medium animate-fade-up" style={{ animationDelay: "200ms", lineHeight: 1.6 }}>
          Connect the front-of-house, kitchen, and customer seamlessly through a powerful NFC-driven ecosystem.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-md animate-fade-up" style={{ animationDelay: "300ms" }}>
          <Link href="/signup"
            className="px-[52px] py-[13px] min-w-[220px] justify-center rounded-2xl font-bold text-white transition-all hover:scale-105 shadow-xl shadow-primary/20 text-base flex items-center gap-sm"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            Start Free Trial
          </Link>
          <Link href="/scan/14"
            className="px-[52px] py-[13px] min-w-[220px] justify-center rounded-2xl font-bold transition-all hover:bg-surface-container-high border-2 border-outline-variant text-base flex items-center gap-sm bg-surface-container-lowest">
            <span className="material-symbols-outlined text-primary" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
            Simulate NFC Scan
          </Link>
        </div>

        {/* Trust badges */}
        <div className="mt-2xl flex flex-wrap items-center justify-center gap-xl animate-fade-up" style={{ animationDelay: "400ms" }}>
          {[
            { icon: "verified_user", label: "PCI Compliant" },
            { icon: "shield_lock", label: "GDPR Ready" },
            { icon: "support_agent", label: "24/7 Support" },
            { icon: "language", label: "Arabic & French" },
          ].map((b) => (
            <div key={b.label} className="flex items-center gap-xs text-on-surface-variant text-sm font-bold opacity-60">
              <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>{b.icon}</span>
              {b.label}
            </div>
          ))}
        </div>
      </section>

      {/* ── Features Section ── */}
      <section id="features" className="py-32 px-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full opacity-5 blur-[120px] pointer-events-none" style={{ background: "var(--color-primary)" }} />
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center mb-2xl">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full text-xs font-bold uppercase tracking-widest mb-md"
              style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)", border: "1px solid rgba(158,61,0,0.15)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
              Platform Features
            </span>
            <h2 className="font-display-lg text-4xl md:text-5xl font-bold mb-md">
              Everything a modern restaurant needs
            </h2>
            <p className="text-lg text-on-surface-variant max-w-2xl mx-auto">
              Built for the pace of a real kitchen — reliable, fast, and beautifully simple.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
            {[
              {
                icon: "nfc",
                color: "var(--color-primary)",
                bg: "rgba(158,61,0,0.08)",
                title: "Instant NFC Ordering",
                desc: "Customers tap their phone to the table — no app download needed. The menu loads instantly and orders are sent directly to the kitchen.",
              },
              {
                icon: "skillet",
                color: "#fea520",
                bg: "rgba(254,165,32,0.1)",
                title: "Real-Time KDS",
                desc: "Orders appear on the kitchen display the moment they are placed. Color-coded urgency, filtering by station, and one-tap status updates.",
              },
              {
                icon: "monitoring",
                color: "#16a34a",
                bg: "rgba(22,163,74,0.08)",
                title: "Live Analytics",
                desc: "Track revenue, peak hours, and top-performing items in real-time. Make menu decisions backed by real data, not guesses.",
              },
              {
                icon: "qr_code_2",
                color: "#7c3aed",
                bg: "rgba(124,58,237,0.08)",
                title: "Printable QR Codes",
                desc: "Generate and print QR codes for every table in seconds. Each code is unique and links directly to the table's order session.",
              },
              {
                icon: "translate",
                color: "#0891b2",
                bg: "rgba(8,145,178,0.08)",
                title: "Multilingual Menus",
                desc: "Support Arabic, French, and English on the same menu. Customers switch language with a single tap — no reload required.",
              },
              {
                icon: "verified_user",
                color: "#d97706",
                bg: "rgba(217,119,6,0.08)",
                title: "Subscription Management",
                desc: "Restaurant owners manage their plans, billing, and usage from a single screen. The Naklo admin panel handles all restaurants from one place.",
              },
            ].map((f) => (
              <div key={f.title}
                className="group p-lg rounded-[28px] border border-outline-variant bg-surface-container-lowest hover:border-primary/40 hover:shadow-lg transition-all duration-300"
                style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-lg transition-transform group-hover:scale-110"
                  style={{ backgroundColor: f.bg }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "28px", color: f.color, fontVariationSettings: "'FILL' 1" }}>{f.icon}</span>
                </div>
                <h3 className="font-display-lg text-xl font-bold mb-sm">{f.title}</h3>
                <p className="text-on-surface-variant leading-relaxed text-base">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ecosystem Grid */}
      <section id="ecosystem" className="py-32 px-xl bg-surface-container-lowest border-y border-outline-variant relative">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center mb-2xl">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full text-xs font-bold uppercase tracking-widest mb-md"
              style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)", border: "1px solid rgba(158,61,0,0.15)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>hub</span>
              The Ecosystem
            </span>
            <h2 className="font-display-lg text-4xl md:text-5xl font-bold mb-md">One Ecosystem, Four Surfaces</h2>
            <p className="text-lg text-on-surface-variant max-w-2xl mx-auto">Everything talks to everything else in real-time. No silos, no lost tickets, no delays.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-lg items-start">
            {/* Card 1 */}
            <div className="p-lg rounded-[32px] bg-background border border-outline-variant shadow-sm group hover:border-primary transition-colors hover:shadow-lg">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-lg transition-transform group-hover:scale-110">
                <span className="material-symbols-outlined text-primary" style={{ fontSize: "28px", fontVariationSettings: "'FILL' 1" }}>restaurant_menu</span>
              </div>
              <h3 className="font-display-lg text-2xl font-bold mb-sm">Customer Menus</h3>
              <p className="text-on-surface-variant mb-lg text-base leading-relaxed">Guests tap their phone to the table. They browse beautiful digital menus, order instantly, and checkout seamlessly without waiting.</p>
              <Link href="/scan/14" className="font-bold text-primary flex items-center gap-xs hover:gap-sm transition-all text-sm">
                Try the Customer Demo <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
              </Link>
            </div>

            {/* Card 2 */}
            <div className="p-lg rounded-[32px] bg-background border border-outline-variant shadow-sm group hover:border-[#fea520] transition-colors hover:shadow-lg">
              <div className="w-14 h-14 rounded-2xl bg-[#fea520]/10 flex items-center justify-center mb-lg transition-transform group-hover:scale-110">
                <span className="material-symbols-outlined" style={{ fontSize: "28px", color: "#fea520", fontVariationSettings: "'FILL' 1" }}>skillet</span>
              </div>
              <h3 className="font-display-lg text-2xl font-bold mb-sm">Kitchen Display (KDS)</h3>
              <p className="text-on-surface-variant mb-lg text-base leading-relaxed">Orders drop into the kitchen instantly. Chefs can easily filter by state, manage tickets, and mark items as ready with a single tap.</p>
              <Link href="/kitchen/display" className="font-bold flex items-center gap-xs hover:gap-sm transition-all text-sm" style={{ color: "#fea520" }}>
                Try the KDS Demo <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
              </Link>
            </div>

            {/* Card 3 */}
            <div className="p-lg rounded-[32px] bg-background border border-outline-variant shadow-sm group hover:border-blue-500 transition-colors hover:shadow-lg">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-lg transition-transform group-hover:scale-110">
                <span className="material-symbols-outlined text-blue-500" style={{ fontSize: "28px", fontVariationSettings: "'FILL' 1" }}>point_of_sale</span>
              </div>
              <h3 className="font-display-lg text-2xl font-bold mb-sm">Waitstaff POS</h3>
              <p className="text-on-surface-variant mb-lg text-base leading-relaxed">A mobile-optimized interface for waitstaff to manage tables, take manual orders, handle cash payments, and get &quot;Call Waiter&quot; alerts.</p>
              <span className="inline-flex items-center gap-xs px-sm py-[2px] rounded-full text-xs font-bold uppercase tracking-widest bg-blue-500/10 text-blue-500 border border-blue-500/20">
                Coming Soon
              </span>
            </div>

            {/* Card 4 */}
            <div className="p-lg rounded-[32px] bg-background border border-outline-variant shadow-sm group hover:border-[#16a34a] transition-colors hover:shadow-lg">
              <div className="w-14 h-14 rounded-2xl bg-[#16a34a]/10 flex items-center justify-center mb-lg transition-transform group-hover:scale-110">
                <span className="material-symbols-outlined text-[#16a34a]" style={{ fontSize: "28px", fontVariationSettings: "'FILL' 1" }}>monitoring</span>
              </div>
              <h3 className="font-display-lg text-2xl font-bold mb-sm">Admin Dashboard</h3>
              <p className="text-on-surface-variant mb-lg text-base leading-relaxed">A powerful command center for restaurant managers. Track revenue in real-time, adjust the menu, and manage staff schedules seamlessly.</p>
              <Link href="/dashboard" className="font-bold flex items-center gap-xs hover:gap-sm transition-all text-sm" style={{ color: "#16a34a" }}>
                Try the Admin Demo <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing Section ── */}
      <section id="pricing" className="py-32 px-xl relative overflow-hidden">
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full opacity-5 blur-[120px] pointer-events-none" style={{ background: "var(--color-secondary)" }} />
        <div className="max-w-[1200px] mx-auto">
          <div className="text-center mb-2xl">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full text-xs font-bold uppercase tracking-widest mb-md"
              style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)", border: "1px solid rgba(158,61,0,0.15)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>payments</span>
              Simple Pricing
            </span>
            <h2 className="font-display-lg text-4xl md:text-5xl font-bold mb-md">
              Plans for every restaurant
            </h2>
            <p className="text-lg text-on-surface-variant max-w-xl mx-auto">
              Start free, scale when you grow. No setup fees, no hidden charges.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
            {/* Free */}
            <div className="flex flex-col p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:shadow-lg transition-all"
              style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
              <div className="mb-lg">
                <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Free</span>
                <div className="mt-sm flex items-baseline gap-xs">
                  <span className="font-display-lg text-5xl font-black">0</span>
                  <span className="text-on-surface-variant font-bold">DZD / mo</span>
                </div>
                <p className="text-sm text-on-surface-variant mt-sm">Perfect for small cafés testing the waters.</p>
              </div>
              <div className="space-y-sm flex-1 mb-xl">
                {["Up to 2 tables", "Digital NFC menu", "Basic KDS display", "Community support", "Naklo branding"].map((f) => (
                  <div key={f} className="flex items-center gap-sm text-sm">
                    <span className="material-symbols-outlined text-green-500" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                    <span>{f}</span>
                  </div>
                ))}
                {["Advanced analytics", "Custom branding", "Multi-role staff", "Priority support"].map((f) => (
                  <div key={f} className="flex items-center gap-sm text-sm opacity-40">
                    <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
              <Link href="/signup?plan=free"
                className="w-full text-center py-md rounded-2xl font-bold border-2 border-outline-variant hover:border-primary hover:text-primary transition-all">
                Get Started Free
              </Link>
            </div>

            {/* Pro — highlighted */}
            <div className="flex flex-col p-xl rounded-[32px] relative overflow-hidden text-white hover:shadow-2xl transition-all"
              style={{ background: "linear-gradient(160deg, var(--color-primary) 0%, #7c2e00 60%, var(--color-secondary) 100%)", boxShadow: "0 20px 60px rgba(158,61,0,0.35)" }}>
              {/* Popular badge */}
              <div className="absolute top-lg right-lg">
                <span className="px-sm py-[3px] rounded-full text-xs font-bold uppercase tracking-widest"
                  style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-on-secondary-container)" }}>
                  Most Popular
                </span>
              </div>
              {/* Glow orb */}
              <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: "var(--color-secondary-container)" }} />
              <div className="mb-lg relative z-10">
                <span className="text-xs font-bold uppercase tracking-widest opacity-80">Pro</span>
                <div className="mt-sm flex items-baseline gap-xs">
                  <span className="font-display-lg text-5xl font-black">4,900</span>
                  <span className="opacity-80 font-bold">DZD / mo</span>
                </div>
                <p className="text-sm opacity-80 mt-sm">For growing restaurants that want the full suite.</p>
              </div>
              <div className="space-y-sm flex-1 mb-xl relative z-10">
                {["Unlimited tables", "Digital NFC menu", "Full KDS with filters", "Advanced analytics", "Custom branding", "Multi-role staff access", "Priority support", "Printable QR codes"].map((f) => (
                  <div key={f} className="flex items-center gap-sm text-sm">
                    <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1", color: "var(--color-secondary-container)" }}>check_circle</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
              <Link href="/signup?plan=pro"
                className="w-full text-center py-md rounded-2xl font-bold transition-all hover:opacity-90 active:scale-95 relative z-10"
                style={{ backgroundColor: "white", color: "var(--color-primary)" }}>
                Start Pro Trial
              </Link>
            </div>

            {/* Enterprise */}
            <div className="flex flex-col p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:shadow-lg transition-all"
              style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
              <div className="mb-lg">
                <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Enterprise</span>
                <div className="mt-sm flex items-baseline gap-xs">
                  <span className="font-display-lg text-5xl font-black">Custom</span>
                </div>
                <p className="text-sm text-on-surface-variant mt-sm">For chains and hotel groups with complex needs.</p>
              </div>
              <div className="space-y-sm flex-1 mb-xl">
                {["Everything in Pro", "Multi-branch management", "Dedicated account manager", "Custom integrations (PMS, ERP)", "SLA guarantee (99.9% uptime)", "Staff training & onboarding", "Custom reporting", "White-label option"].map((f) => (
                  <div key={f} className="flex items-center gap-sm text-sm">
                    <span className="material-symbols-outlined text-green-500" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
              <a href="mailto:sales@naklo.dz"
                className="w-full text-center py-md rounded-2xl font-bold border-2 border-outline-variant hover:border-primary hover:text-primary transition-all">
                Contact Sales
              </a>
            </div>
          </div>

          {/* FAQ-style note */}
          <p className="text-center text-sm text-on-surface-variant mt-xl opacity-60">
            All plans include a 14-day free trial. No credit card required. Cancel anytime.
          </p>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="py-24 px-xl">
        <div className="max-w-[900px] mx-auto rounded-[40px] text-center text-white relative overflow-hidden"
          style={{ background: "linear-gradient(135deg, var(--color-primary), #7c2e00, var(--color-secondary))", padding: "60px 40px" }}>
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
          <div className="relative z-10">
            <span className="material-symbols-outlined mb-md" style={{ fontSize: "40px", fontVariationSettings: "'FILL' 1", color: "var(--color-secondary-container)" }}>nfc</span>
            <h2 className="font-display-lg text-4xl md:text-5xl font-black mb-md">Ready to modernize your restaurant?</h2>
            <p className="text-lg opacity-80 max-w-xl mx-auto mb-xl">Join restaurants across Algeria who are saving time, reducing errors, and delighting their guests with Naklo.</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-md">
              <Link href="/signup"
                className="px-xl py-md rounded-2xl font-bold transition-all hover:opacity-90 active:scale-95 shadow-lg"
                style={{ backgroundColor: "white", color: "var(--color-primary)", fontSize: "16px" }}>
                Start Free Today
              </Link>
              <Link href="/scan/14"
                className="px-xl py-md rounded-2xl font-bold transition-all border-2 border-white/40 hover:border-white text-white"
                style={{ fontSize: "16px" }}>
                See it in Action
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-xl px-xl border-t border-outline-variant">
        <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row items-center justify-between gap-lg">
          <div className="flex items-center gap-sm opacity-70">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>nfc</span>
            <span className="font-display-lg font-bold text-lg">Naklo Food Tech</span>
          </div>
          <div className="flex items-center gap-xl text-sm font-bold text-on-surface-variant">
            <a href="#features" className="hover:text-primary transition-colors">Features</a>
            <a href="#ecosystem" className="hover:text-primary transition-colors">Ecosystem</a>
            <a href="#pricing" className="hover:text-primary transition-colors">Pricing</a>
            <Link href="/login" className="hover:text-primary transition-colors">Login</Link>
          </div>
          <p className="text-sm text-on-surface-variant opacity-50">© 2026 Naklo Dining Ecosystem. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
