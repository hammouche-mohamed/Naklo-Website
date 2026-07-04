import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact - Naklo Food Tech",
  description: "Get in touch with Naklo for support, sales, or general inquiries.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background font-body-md text-on-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 w-full z-50 flex items-center justify-between px-xl h-20 bg-background/80 backdrop-blur-lg border-b border-outline-variant">
        <Link href="/" className="flex items-center gap-sm">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary to-primary-container">
            <span className="material-symbols-outlined text-white" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <span className="font-display-lg text-2xl font-bold text-primary tracking-tight">Naklo</span>
        </Link>
        <div className="hidden md:flex items-center gap-xl font-bold text-on-surface-variant text-sm">
          <Link href="/#features" className="hover:text-primary transition-colors">Features</Link>
          <Link href="/#ecosystem" className="hover:text-primary transition-colors">Ecosystem</Link>
          <Link href="/#pricing" className="hover:text-primary transition-colors">Pricing</Link>
          <Link href="/contact" className="hover:text-primary transition-colors">Contact</Link>
        </div>
        <div className="flex items-center gap-md">
          <Link href="/login" className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-xs"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            Sign in
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-xl overflow-hidden flex flex-col items-center justify-center text-center">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[80%] rounded-full opacity-20 blur-[100px] pointer-events-none" style={{ background: "radial-gradient(circle, var(--color-primary), transparent)" }} />
        
        <h1 className="font-display-lg text-5xl md:text-6xl font-black tracking-tighter max-w-[800px] leading-[1.1] mb-lg">
          Get in touch
        </h1>
        <p className="text-xl text-on-surface-variant max-w-[600px] mb-xl">
          Have questions? We're here to help. Reach out to our team for support, sales, or general inquiries.
        </p>
      </section>

      {/* Contact Cards */}
      <section className="py-20 px-xl">
        <div className="max-w-[1000px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-lg">
          {/* Email Card */}
          <div className="p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:border-primary transition-colors hover:shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-lg">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>mail</span>
            </div>
            <h3 className="font-display-lg text-2xl font-bold mb-sm">Email</h3>
            <p className="text-on-surface-variant mb-lg">Send us an email for general inquiries or support.</p>
            <a href="mailto:contact@naklo.dz" className="font-bold text-primary text-lg hover:underline">
              contact@naklo.dz
            </a>
          </div>

          {/* Phone Card */}
          <div className="p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:border-primary transition-colors hover:shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-lg">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>phone</span>
            </div>
            <h3 className="font-display-lg text-2xl font-bold mb-sm">Phone</h3>
            <p className="text-on-surface-variant mb-lg">Call us for urgent matters or sales inquiries.</p>
            <a href="tel:+213555123456" className="font-bold text-primary text-lg hover:underline">
              +213 555 123 456
            </a>
          </div>

          {/* Sales Card */}
          <div className="p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:border-primary transition-colors hover:shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-lg">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>shopping_bag</span>
            </div>
            <h3 className="font-display-lg text-2xl font-bold mb-sm">Sales</h3>
            <p className="text-on-surface-variant mb-lg">Interested in our enterprise solutions?</p>
            <a href="mailto:sales@naklo.dz" className="font-bold text-primary text-lg hover:underline">
              sales@naklo.dz
            </a>
          </div>

          {/* Support Card */}
          <div className="p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:border-primary transition-colors hover:shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-lg">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>support_agent</span>
            </div>
            <h3 className="font-display-lg text-2xl font-bold mb-sm">Support</h3>
            <p className="text-on-surface-variant mb-lg">Need help with your account or technical issues?</p>
            <a href="mailto:support@naklo.dz" className="font-bold text-primary text-lg hover:underline">
              support@naklo.dz
            </a>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-xl">
        <div className="max-w-[800px] mx-auto rounded-[40px] text-center text-white relative overflow-hidden"
          style={{ background: "linear-gradient(135deg, var(--color-primary), #7c2e00, var(--color-secondary))", padding: "60px 40px" }}>
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
          <div className="relative z-10">
            <h2 className="font-display-lg text-4xl font-black mb-md">Ready to get started?</h2>
            <p className="text-lg opacity-80 max-w-[500px] mx-auto mb-[40px]">
              Join hundreds of restaurants across Algeria using Naklo to modernize their dining experience.
            </p>
            <Link href="/login"
              className="px-xl py-md rounded-2xl font-bold transition-all hover:opacity-90 active:scale-95 shadow-lg inline-block"
              style={{ backgroundColor: "white", color: "var(--color-primary)", fontSize: "16px" }}>
              Sign in to your account
            </Link>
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
            <Link href="/" className="hover:text-primary transition-colors">Home</Link>
            <Link href="/#features" className="hover:text-primary transition-colors">Features</Link>
            <Link href="/#pricing" className="hover:text-primary transition-colors">Pricing</Link>
            <Link href="/contact" className="hover:text-primary transition-colors">Contact</Link>
          </div>
          <p className="text-sm text-on-surface-variant opacity-50">© 2026 Naklo Dining Ecosystem. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
