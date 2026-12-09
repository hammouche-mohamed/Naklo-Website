"use client";

import { useState } from "react";
import { Confirm, Empty, Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { useAlerts } from "@/lib/staff/alerts";
import { useStaffFlags } from "@/lib/staff/flags";
import { useStaffT, minutesSince, type StaffKey } from "@/lib/staff/i18n";
import { playAlert, unlockAudio } from "@/lib/sounds";

const TYPE_ICON: Record<string, string> = {
  waiter_call: "room_service",
  order_ready: "restaurant",
  new_order: "receipt_long",
  order_cancelled: "block",
  order_paid: "payments",
  order_completed: "check",
  table_freed: "table_restaurant",
  table_reserved: "event_seat",
  low_stock: "inventory_2",
};
const URGENT = new Set(["waiter_call", "order_ready"]);
const TYPE_TITLE: Record<string, StaffKey> = { waiter_call: "waiterCall", order_ready: "orderReady", new_order: "newOrder" };

export default function AlertsView() {
  const { t, time } = useStaffT();
  const toast = useStaffToast();
  const { notifications, unread, loaded, failed, refresh, soundOn, volume, setSoundOn, setVolume, markRead, claim, release, clearAll, remove } = useAlerts();
  const { role } = useStaffFlags();
  const { lang } = useStaffT();
  const giveBack = lang === "ar" ? "إرجاع للجميع" : lang === "en" ? "Give back" : "Rendre";
  const staffRole = role === "WAITER" || role === "KITCHEN" || role === "CASHIER"; // the owner does not take tasks
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const ago = (iso: string) => {
    const m = minutesSince(iso);
    return m < 1 ? t("now") : m < 60 ? t("minutes", { n: m }) : time(iso);
  };

  /** Server titles are English-only; localise the common types on screen */
  const titleOf = (n: { type: string; title: string; description: string }) => {
    const key = TYPE_TITLE[n.type];
    if (!key) return n.title;
    const table = /Table\s+(\S+)/.exec(n.description)?.[1];
    return table ? `${t(key)} · ${t("table")} ${table}` : t(key);
  };

  return (
    <div className="mx-auto max-w-[60rem] px-4 pb-10 pt-6 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{t("alerts")}</h1>
          <p className="tabular mt-1 text-[13px] text-s-ink-3">{t("unread", { n: unread })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unread > 0 && (
            <SButton size="sm" onClick={() => markRead()}>
              <Icon name="done_all" size={16} />
              {t("markAllRead")}
            </SButton>
          )}
          {notifications.length > 0 && (
            <SButton size="sm" variant="quiet" onClick={() => setConfirmClear(true)}>
              {t("clear")}
            </SButton>
          )}
        </div>
      </div>

      {/* Sound */}
      <div className="mt-6 flex flex-wrap items-center gap-4 rounded-[14px] border border-s-line bg-s-surface px-4 py-3">
        <button
          type="button"
          role="switch"
          aria-checked={soundOn}
          onClick={() => setSoundOn(!soundOn)}
          className="flex items-center gap-3 text-[14px]"
        >
          <span className={`relative h-6 w-10 rounded-full transition-colors ${soundOn ? "bg-s-accent" : "bg-s-line-strong"}`}>
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-s-ink transition-[inset-inline-start] ${soundOn ? "start-[18px]" : "start-0.5"}`}
            />
          </span>
          <Icon name={soundOn ? "volume_up" : "volume_off"} size={20} className="text-s-ink-2" />
          {t("sound")}
        </button>
        <label className="flex min-w-[200px] flex-1 items-center gap-3 text-[13px] text-s-ink-3">
          {t("volume")}
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            disabled={!soundOn}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="h-1 flex-1 cursor-pointer accent-[var(--color-s-accent)] disabled:opacity-40"
          />
          <span className="tabular w-10 text-end text-s-ink-2">{Math.round(volume * 100)}%</span>
        </label>
        <SButton
          size="sm"
          variant="quiet"
          disabled={!soundOn}
          onClick={async () => {
            await unlockAudio();
            await playAlert("ready", volume);
          }}
        >
          {t("testSound")}
        </SButton>
      </div>

      {/* List */}
      {!loaded && failed ? (
        <div className="mt-6">
          <LoadFailed onRetry={refresh} />
        </div>
      ) : !loaded ? (
        <div className="mt-6 flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-[12px] bg-s-surface" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="mt-8">
          <Empty icon="notifications_off" title={t("noAlerts")} body={t("noAlertsBody")} />
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-s-line border-y border-s-line">
          {notifications.map((n, idx) => {
            const urgent = URGENT.has(n.type) && !n.read;
            const claimable = staffRole && URGENT.has(n.type) && !n.read && !n.claimedById && !n.claimedByMe;
            const mine = staffRole && !!n.claimedByMe;
            return (
              <li key={n.id} style={{ "--i": idx } as React.CSSProperties} className="a-rise relative">
                <button
                  type="button"
                  onClick={() => !n.read && markRead(n.id)}
                  disabled={n.read}
                  className={`flex w-full items-start gap-4 py-4 ps-2 pe-12 text-start transition-colors ${n.read ? "cursor-default" : "hover:bg-s-surface"}`}
                >
                  <span
                    className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border ${
                      urgent ? "border-s-accent/50 bg-s-accent-soft text-s-accent" : "border-s-line text-s-ink-3"
                    }`}
                  >
                    <Icon name={TYPE_ICON[n.type] ?? "notifications"} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={`min-w-0 break-words text-[15px] ${n.read ? "text-s-ink-2" : "font-medium text-s-ink"}`}>{titleOf(n)}</span>
                      <span className="tabular shrink-0 text-[12px] text-s-ink-3">{ago(n.createdAt)}</span>
                    </span>
                    <span className={`mt-0.5 block text-[13px] ${n.read ? "text-s-ink-3" : "text-s-ink-2"}`}>{n.description}</span>
                  </span>
                  {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-s-accent" aria-hidden="true" />}
                </button>
                <button type="button" onClick={() => remove(n.id)} aria-label={t("removeAlert")} title={t("removeAlert")} className="absolute end-1 top-3 grid h-9 w-9 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                  <Icon name="close" size={18} />
                </button>
                {(claimable || (mine && !n.read)) && (
                  <div className="flex items-center gap-3 pb-4 ps-16 pe-2">
                    {claimable ? (
                      <SButton
                        size="sm"
                        variant="primary"
                        onClick={async () => {
                          const r = await claim(n.id);
                          if (r === "taken") toast.show(t("alreadyTaken"), "error");
                          else if (r === "error") toast.show(t("failed"), "error");
                        }}
                      >
                        <Icon name="front_hand" size={16} />
                        {t("takeIt")}
                      </SButton>
                    ) : (
                      <span className="flex items-center gap-3 text-[13px] text-s-free">
                        <span className="flex items-center gap-1.5">
                          <Icon name="check_circle" size={16} />
                          {t("takenByYou")}
                        </span>
                        <button type="button" onClick={() => release(n.id)} className="text-s-ink-3 underline underline-offset-2 hover:text-s-ink">
                          {giveBack}
                        </button>
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Confirm
        open={confirmClear}
        danger
        title={t("clearQ")}
        body={t("clearBody")}
        confirmLabel={t("clear")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={async () => {
          setBusy(true);
          const ok = await clearAll();
          setBusy(false);
          setConfirmClear(false);
          if (!ok) toast.show(t("failed"), "error");
        }}
        onClose={() => setConfirmClear(false)}
      />
      {toast.node}
    </div>
  );
}
