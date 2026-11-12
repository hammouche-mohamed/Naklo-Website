"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { Icon } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";

interface Branch {
  id: string;
  name: string;
  isCurrent: boolean;
  canOperate: boolean;
}

/** The restaurant card at the top of the sidebar: shows the current branch and lets the owner switch. */
export default function BranchSwitcher() {
  const { t } = useAdminT();
  const { restaurant } = useAdmin();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/admin/branches", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setBranches(d.branches ?? []))
      .catch(() => {});
  }, [restaurant?.id]);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const switchTo = async (b: Branch) => {
    if (b.isCurrent) return setOpen(false);
    const res = await fetch("/api/admin/branches/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId: b.id }) });
    if (res.ok) window.location.assign("/dashboard"); // full reload: every screen starts again on the new branch
  };

  return (
    <div ref={ref} className="relative mx-3 mb-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-3 rounded-[12px] border border-s-line bg-s-surface px-3 py-2.5 text-start transition-colors hover:border-s-line-strong"
      >
        {restaurant?.logo ? (
          <img src={restaurant.logo} alt="" width={32} height={32} className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="font-dish grid h-8 w-8 shrink-0 place-items-center rounded-full bg-s-accent text-[16px] text-s-on-accent">{(restaurant?.name ?? "N").charAt(0)}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium">{restaurant?.name ?? "…"}</span>
          <span className="block truncate text-[11px] text-s-ink-3">{restaurant?.plan ?? ""}</span>
        </span>
        <Icon name="unfold_more" size={18} className="shrink-0 text-s-ink-3" />
      </button>

      {open && (
        <div role="menu" className="g-rise absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-[12px] border border-s-line bg-s-raised shadow-lg">
          {branches.length > 1 && (
            <ul className="max-h-60 overflow-y-auto py-1">
              {branches.map((b) => (
                <li key={b.id}>
                  <button type="button" role="menuitem" onClick={() => switchTo(b)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-start text-[14px] hover:bg-s-hover">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${b.canOperate ? "bg-s-free" : "bg-s-danger"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{b.name}</span>
                    {b.isCurrent && <Icon name="check" size={16} className="text-s-accent" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link href="/branches" onClick={() => setOpen(false)} role="menuitem" className="flex items-center gap-2.5 border-t border-s-line px-3 py-2.5 text-[13px] text-s-ink-2 hover:bg-s-hover">
            <Icon name="store" size={16} />
            {t("branchesManage")}
          </Link>
        </div>
      )}
    </div>
  );
}
