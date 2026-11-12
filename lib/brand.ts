/**
 * Naklo company details shown on the public site, login help and receipts.
 * Set the NEXT_PUBLIC_* variables in .env to override without touching code.
 */
export const NAKLO = {
  email: process.env.NEXT_PUBLIC_NAKLO_EMAIL || "contact@naklo.dz",
  phone: process.env.NEXT_PUBLIC_NAKLO_PHONE || "+213 555 12 34 56",
  city: "Alger",
  // the legal entity named in the Terms and Privacy pages: set NEXT_PUBLIC_NAKLO_LEGAL_NAME in .env (company name, NIF/RC, address)
  legalName: process.env.NEXT_PUBLIC_NAKLO_LEGAL_NAME || "Naklo",
  // where "Powered by Naklo" points (the marketing site; "/" until the real domain is set)
  site: process.env.NEXT_PUBLIC_NAKLO_SITE || "/",
};

export const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, "")}`;
