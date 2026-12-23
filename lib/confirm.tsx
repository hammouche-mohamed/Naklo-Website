"use client";

/**
 * App-wide confirmations.
 *   const confirm = useConfirm();            if (!(await confirm({ title, body }))) return;
 *   const close = useGuardedClose(dirty, onClose);   // editors: asks before throwing away unsaved work
 *   useUnsavedChanges(dirty);                        // pages: asks before leaving through a link or closing the tab
 */
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Confirm } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}
type Ask = (o: ConfirmOptions) => Promise<boolean>;
type Pending = ConfirmOptions & { resolve: (v: boolean) => void };

const Ctx = createContext<Ask>(async () => true);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useStaffT();
  const [req, setReq] = useState<Pending | null>(null);

  const ask = useCallback<Ask>(
    (o) =>
      new Promise<boolean>((resolve) => {
        // a newer question replaces an older one (the older one counts as "no")
        setReq((prev) => {
          prev?.resolve(false);
          return { ...o, resolve };
        });
      }),
    []
  );

  const done = (v: boolean) => {
    req?.resolve(v);
    setReq(null);
  };

  return (
    <Ctx.Provider value={ask}>
      {children}
      {req && (
        // .staff scope gives the dialog its colours (and dark mode) on every page; it takes no space of its own
        <div className="staff" style={{ minHeight: 0, height: 0, background: "transparent" }}>
          <Confirm
            open
            danger={req.danger}
            title={req.title}
            body={req.body}
            confirmLabel={req.confirmLabel ?? t("confirm")}
            cancelLabel={req.cancelLabel ?? t("cancel")}
            onConfirm={() => done(true)}
            onClose={() => done(false)}
          />
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);

/** Close handler for an editor: when `dirty`, asks "keep editing / leave" first. */
export function useGuardedClose(dirty: boolean, onClose: () => void) {
  const ask = useConfirm();
  const { t } = useStaffT();
  const dirtyRef = useRef(dirty);
  const onCloseRef = useRef(onClose);
  dirtyRef.current = dirty;
  onCloseRef.current = onClose;
  return useCallback(async () => {
    if (dirtyRef.current) {
      const leave = await ask({ title: t("unsavedTitle"), body: t("unsavedBody"), confirmLabel: t("leaveAnyway"), cancelLabel: t("keepEditing"), danger: true });
      if (!leave) return;
    }
    onCloseRef.current();
  }, [ask, t]);
}

/** Page with a form: warns before leaving by a link click, reload or closing the tab while `dirty`. */
export function useUnsavedChanges(dirty: boolean) {
  const ask = useConfirm();
  const router = useRouter();
  const { t } = useStaffT();

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = async (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      e.stopPropagation();
      const leave = await ask({ title: t("unsavedTitle"), body: t("unsavedBody"), confirmLabel: t("leaveAnyway"), cancelLabel: t("keepEditing"), danger: true });
      if (leave) router.push(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, ask, router, t]);
}
