"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/staff/ui";
import { dismissRejected, useOutbox } from "@/lib/offline/outbox";
import { installNetWatch, useTrouble } from "@/lib/offline/netWatch";
import { useStaffT } from "@/lib/staff/i18n";

// started when this file loads, before any screen asks for its data, so the first calls are watched too
installNetWatch();

/** Thin status strip under the header: offline, sending queued actions, all sent, or refused actions. */
export default function ConnectionBanner() {
  const { t } = useStaffT();
  const { online, pending, sending, rejected, justSent } = useOutbox();
  const trouble = useTrouble();
  // sent back here from a page this role may not open (see proxy.ts): say so once, then clean the address
  const [pageDenied, setPageDenied] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("denied") !== "1") return;
    setPageDenied(true);
    q.delete("denied");
    const rest = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
    const id = setTimeout(() => setPageDenied(false), 9000);
    return () => clearTimeout(id);
  }, []);

  let tone: "warn" | "info" | "ok" | "error" | null = null;
  let text = "";
  let icon = "cloud_off";
  let action: { label: string; run: () => void } | null = null;
  if (trouble === "expired") {
    tone = "error";
    text = t("sessionExpired");
    icon = "lock_clock";
    action = { label: t("signInAgain"), run: () => window.location.assign("/login?expired=1") };
  } else if (trouble === "replaced") {
    tone = "error";
    text = t("anotherDeviceTitle");
    icon = "devices";
    action = { label: t("signInAgain"), run: () => window.location.assign("/login?replaced=1") };
  } else if (rejected > 0) {
    tone = "error";
    text = t("queueRejected", { n: rejected });
    icon = "error";
  } else if (!online) {
    tone = "warn";
    text = pending > 0 ? `${t("offlineBanner")} ${t("offlineQueued", { n: pending })}` : t("offlineBanner");
  } else if (trouble === "server") {
    tone = "warn";
    text = t("serverTrouble");
    icon = "warning";
    action = { label: t("reloadPage"), run: () => window.location.reload() };
  } else if (pageDenied) {
    tone = "error";
    text = t("pageDenied");
    icon = "block";
  } else if (trouble === "denied") {
    tone = "error";
    text = t("accessDenied");
    icon = "block";
  } else if (pending > 0) {
    tone = "info";
    text = t("sendingQueue", { n: pending });
    icon = "sync";
  } else if (justSent > 0 && !sending) {
    tone = "ok";
    text = t("queueSent");
    icon = "check_circle";
  }
  if (trouble === "replaced") {
    return (
      <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="device-replaced-title">
        <div className="w-full max-w-md rounded-[18px] border border-s-line bg-s-surface p-5 shadow-2xl">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-s-danger-soft text-s-danger">
            <Icon name="devices" size={22} />
          </div>
          <h2 id="device-replaced-title" className="mt-4 font-dish text-[26px] leading-tight text-s-ink">
            {t("anotherDeviceTitle")}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-s-ink-2">
            {t("anotherDeviceBody")}
          </p>
          <button
            type="button"
            onClick={() => window.location.assign("/login?replaced=1")}
            className="mt-5 h-12 w-full rounded-[10px] bg-s-accent text-[14px] font-medium text-s-on-accent"
          >
            {t("signInAgain")}
          </button>
        </div>
      </div>
    );
  }
  if (!tone) return null;

  const cls = {
    warn: "border-s-busy/40 text-s-ink",
    info: "border-s-line text-s-ink-2",
    ok: "border-s-free/40 text-s-ink",
    error: "border-s-danger/50 text-s-ink",
  }[tone];
  const iconCls = { warn: "text-s-busy", info: "text-s-ink-3", ok: "text-s-free", error: "text-s-danger" }[tone];

  return (
    <div role={tone === "error" || tone === "warn" ? "alert" : "status"} className={`border-b bg-s-surface ${cls}`}>
      <div className="mx-auto flex max-w-[90rem] items-center gap-3 px-4 py-2 text-[13px] md:px-6">
        <Icon name={icon} size={18} className={iconCls} />
        <span className="min-w-0 flex-1">{text}</span>
        {action && (
          <button type="button" onClick={action.run} className="shrink-0 rounded-[8px] border border-current px-3 py-1 text-[13px] font-medium hover:bg-s-hover">
            {action.label}
          </button>
        )}
        {tone === "error" && rejected > 0 && (
          <button type="button" onClick={dismissRejected} aria-label="OK" className="grid h-7 w-7 place-items-center rounded-full hover:bg-s-hover">
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
