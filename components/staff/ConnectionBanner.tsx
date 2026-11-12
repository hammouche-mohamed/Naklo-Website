"use client";

import { Icon } from "@/components/staff/ui";
import { dismissRejected, useOutbox } from "@/lib/offline/outbox";
import { useStaffT } from "@/lib/staff/i18n";

/** Thin status strip under the header: offline, sending queued actions, all sent, or refused actions. */
export default function ConnectionBanner() {
  const { t } = useStaffT();
  const { online, pending, sending, rejected, justSent } = useOutbox();

  let tone: "warn" | "info" | "ok" | "error" | null = null;
  let text = "";
  let icon = "cloud_off";
  if (rejected > 0) {
    tone = "error";
    text = t("queueRejected", { n: rejected });
    icon = "error";
  } else if (!online) {
    tone = "warn";
    text = pending > 0 ? `${t("offlineBanner")} ${t("offlineQueued", { n: pending })}` : t("offlineBanner");
  } else if (pending > 0) {
    tone = "info";
    text = t("sendingQueue", { n: pending });
    icon = "sync";
  } else if (justSent > 0 && !sending) {
    tone = "ok";
    text = t("queueSent");
    icon = "check_circle";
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
        {tone === "error" && (
          <button type="button" onClick={dismissRejected} aria-label="OK" className="grid h-7 w-7 place-items-center rounded-full hover:bg-s-hover">
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
