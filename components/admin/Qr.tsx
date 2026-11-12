"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Icon } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { isLocalUrl, tableUrl, takeawayUrl } from "@/lib/publicUrl";

/** Renders a QR code as inline SVG (crisp at any size, prints perfectly). */
export function QrSvg({ value, size = 160, className = "" }: { value: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#17130f", light: "#ffffff" } })
      .then((s) => alive && setSvg(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      role="img"
      aria-label={value}
      className={`overflow-hidden rounded-[8px] bg-white ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", `<svg width="${size}" height="${size}" `) }}
    />
  );
}

/** QR target for a table (custom = the restaurant's own public address, if it set one). */
export function tableQrUrl(tableId: string, custom?: string | null) {
  return tableUrl(tableId, custom);
}

export function shareUrlFor(slug: string, custom?: string | null) {
  return takeawayUrl(slug, custom);
}

/** Warns when QR codes would point at this computer instead of the real website. */
export function QrAddressNotice({ url }: { url: string }) {
  const { t } = useAdminT();
  if (!url || !isLocalUrl(url)) return null;
  let host = url;
  try {
    host = new URL(url).host;
  } catch {}
  return (
    <div role="alert" className="mb-5 flex items-start gap-3 rounded-[12px] border border-s-busy/40 bg-s-surface px-4 py-3 text-[13px] leading-relaxed">
      <Icon name="warning" size={20} className="mt-0.5 shrink-0 text-s-busy" />
      <p>
        {t("qrLocalWarn", { host })} <span className="text-s-ink-2">{t("qrLocalFix")}</span>
      </p>
    </div>
  );
}

function save(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadQrPng(value: string, filename: string) {
  const url = await QRCode.toDataURL(value, { width: 1024, margin: 2, errorCorrectionLevel: "M" });
  save(url, filename);
}

export async function downloadQrSvg(value: string, filename: string) {
  const s = await QRCode.toString(value, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  const url = URL.createObjectURL(new Blob([s], { type: "image/svg+xml" }));
  save(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
