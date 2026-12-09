"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * "Install app" in the header. Android and desktop browsers install with one tap;
 * iPhone/iPad can't, so we show the three Safari steps instead. Hidden once installed.
 */
export default function InstallButton({ showLabel = false }: { showLabel?: boolean }) {
  const { t } = useStaffT();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    const ua = navigator.userAgent;
    // iPadOS reports itself as a Mac with touch
    setIos(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!prompt && !ios)) return null;

  const click = async () => {
    if (prompt) {
      await prompt.prompt();
      await prompt.userChoice.catch(() => null);
      setPrompt(null);
    } else {
      setHelp(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={click}
        aria-label={t("installApp")}
        title={t("installApp")}
        className="flex h-10 items-center gap-2 rounded-[10px] px-2.5 text-[13px] text-s-ink-3 transition-colors hover:bg-s-hover hover:text-s-ink"
      >
        <Icon name="install_mobile" size={20} />
        <span className={showLabel ? "" : "hidden lg:inline"}>{t("installApp")}</span>
      </button>

      {help && (
        <div className="fixed inset-0 z-[90] grid place-items-end p-4 sm:place-items-center" role="dialog" aria-modal="true" aria-label={t("installTitle")}>
          <div className="absolute inset-0 bg-black/65" onClick={() => setHelp(false)} aria-hidden="true" />
          <div className="relative w-full max-w-[26rem] rounded-[16px] border border-s-line bg-s-surface p-6">
            <h2 className="font-dish text-[28px] leading-tight">{t("installTitle")}</h2>
            <ol className="mt-4 flex flex-col gap-3 text-[14px] text-s-ink-2">
              {[t("installStep1"), t("installStep2"), t("installStep3")].map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full border border-s-line-strong text-[12px] text-s-ink">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setHelp(false)} className="mt-6 min-h-11 w-full rounded-[10px] bg-s-accent text-[14px] font-medium text-s-on-accent hover:brightness-110">
              {t("close")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
