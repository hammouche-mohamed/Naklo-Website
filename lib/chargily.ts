import crypto from "crypto";

/**
 * Chargily Pay v2 (Edahabia, CIB). Docs: https://dev.chargily.com/pay-v2/introduction
 *  CHARGILY_SECRET_KEY   test_sk_… (test mode, fake money) or live_sk_… (real payments). Keep it in .env, never in the code.
 *  CHARGILY_FEES         who pays Chargily's fee: merchant (default, you), customer, or split
 *  CHARGILY_API_URL      optional override (tests use a local fake server)
 */
export const chargilyConfigured = () => !!process.env.CHARGILY_SECRET_KEY;

const secret = () => process.env.CHARGILY_SECRET_KEY ?? "";
const base = () => process.env.CHARGILY_API_URL?.replace(/\/+$/, "") || (secret().startsWith("test_") ? "https://pay.chargily.net/test/api/v2" : "https://pay.chargily.net/api/v2");

export interface ChargilyCheckout {
  id: string;
  status: "pending" | "processing" | "paid" | "failed" | "canceled" | "expired" | string;
  amount: number;
  currency?: string;
  payment_method?: string | null;
  checkout_url?: string;
  livemode?: boolean;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(base() + path, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", Accept: "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {}
  if (!res.ok) {
    const msg = (data as { message?: string } | null)?.message ?? text.slice(0, 200);
    throw new Error(`Chargily ${res.status}: ${msg}`);
  }
  return data as T;
}

export function createCheckout(p: {
  amount: number;
  successUrl: string;
  failureUrl: string;
  webhookUrl?: string;
  description: string;
  locale?: string;
  paymentMethod?: string;
}) {
  const fees = ["merchant", "customer", "split"].includes(process.env.CHARGILY_FEES ?? "") ? process.env.CHARGILY_FEES : "merchant";
  return call<ChargilyCheckout>("/checkouts", {
    method: "POST",
    body: JSON.stringify({
      amount: p.amount,
      currency: "dzd",
      success_url: p.successUrl,
      failure_url: p.failureUrl,
      ...(p.webhookUrl ? { webhook_endpoint: p.webhookUrl } : {}),
      description: p.description,
      locale: ["ar", "en", "fr"].includes(p.locale ?? "") ? p.locale : "fr",
      ...(p.paymentMethod === "cib" || p.paymentMethod === "edahabia" ? { payment_method: p.paymentMethod } : {}),
      chargily_pay_fees_allocation: fees,
    }),
  });
}

export const getCheckout = (id: string) => call<ChargilyCheckout>(`/checkouts/${encodeURIComponent(id)}`);

/** The webhook's `signature` header is the HMAC-SHA256 (hex) of the RAW body with the secret key. */
export function verifySignature(rawBody: string, signature: string | null): boolean {
  if (!signature || !secret()) return false;
  const expected = crypto.createHmac("sha256", secret()).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
