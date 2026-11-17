"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { fieldCls } from "@/components/admin-panel/FilterBar";
import { useConfirm } from "@/lib/confirm";
import { ROOT_HOST } from "@/lib/hosts";

interface Addr {
  id: string;
  name: string;
  slug: string;
  slugChosenAt?: string | null;
  slugReleaseAt?: string | null;
  slugReleasedAt?: string | null;
}
type Check = { result: "" | "ok" | "same" | "format" | "reserved" | "held" | "old"; holder?: string };

const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
const root = ROOT_HOST || "naklo.dz";

/** Platform-only: one restaurant's address. Change it by hand, or take it back (then assign a new one so the restaurant is reachable again). */
export default function RestaurantAddressBox({ r, onChanged }: { r: Addr; onChanged: () => Promise<unknown> | void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [keepOld, setKeepOld] = useState(true);
  const [check, setCheck] = useState<Check>({ result: "" });
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const noAddress = !!r.slugReleasedAt && !r.slugChosenAt; // taken back: the restaurant has only a neutral name

  useEffect(() => {
    setName("");
    setCheck({ result: "" });
  }, [r.id, r.slug]);
  useEffect(() => {
    const v = name.trim().toLowerCase();
    if (!v) return void setCheck({ result: "" });
    const n = ++seq.current;
    const timer = setTimeout(() => {
      fetch(`/api/admin-panel/restaurants/${r.id}/address?check=${encodeURIComponent(v)}`)
        .then((x) => (x.ok ? x.json() : null))
        .then((d) => n === seq.current && d && setCheck(d))
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [name, r.id]);

  const send = async (body: Record<string, unknown>, ask: { title: string; body: string; confirmLabel: string; danger?: boolean }, ok: string) => {
    if (!(await confirm(ask))) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin-panel/restaurants/${r.id}/address`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Échec");
      toast.show(ok);
      setName("");
      await onChanged();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Échec", "error");
    } finally {
      setBusy(false);
    }
  };

  const slug = name.trim().toLowerCase();
  const msg =
    check.result === "ok"
      ? "Disponible"
      : check.result === "old"
        ? `Ancienne adresse de « ${check.holder} » : vous pouvez la reprendre (sa redirection disparaît)`
        : check.result === "held"
          ? `Déjà utilisée par « ${check.holder} ». Changez d'abord l'adresse de ce restaurant.`
          : check.result === "same"
            ? "C'est déjà son adresse"
            : check.result === "reserved"
              ? "Nom réservé à la plateforme"
              : check.result === "format"
                ? "3 à 30 caractères : lettres minuscules, chiffres et tirets au milieu"
                : "";
  const usable = check.result === "ok" || check.result === "old";

  return (
    <div className="space-y-3 border-t border-s-line pt-6">
      <p className="s-label text-s-ink-3">Adresse du restaurant</p>
      <p className="rounded-[10px] bg-s-raised px-3 py-2 text-[15px]" dir="ltr" translate="no">
        {noAddress ? "aucune adresse" : `${r.slug}.${root}`}
      </p>
      {noAddress && (
        <p className="flex items-start gap-2 rounded-[10px] border border-s-danger/40 px-3 py-2 text-[13px] text-s-danger">
          <Icon name="warning" size={18} />
          <span>Adresse retirée le {day(r.slugReleasedAt!)} : ce restaurant n&apos;est pas joignable par son nom. Donnez-lui une nouvelle adresse, ou laissez-le la choisir après son abonnement.</span>
        </p>
      )}
      {r.slugReleaseAt && !noAddress && (
        <p className="flex items-start gap-2 rounded-[10px] border border-s-line px-3 py-2 text-[13px] text-s-ink-2">
          <Icon name="schedule" size={18} />
          <span>Essai terminé sans abonnement : l&apos;adresse sera retirée le {day(r.slugReleaseAt)} (le restaurateur a été prévenu). S&apos;il s&apos;abonne ou si vous prolongez l&apos;essai, le compte à rebours s&apos;arrête.</span>
        </p>
      )}
      <div className="flex items-center gap-2" dir="ltr">
        <input value={name} onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} maxLength={30} autoComplete="off" spellCheck={false} placeholder="nouvelle adresse" aria-label="Nouvelle adresse" className={`${fieldCls} min-w-0 flex-1`} />
        <span className="shrink-0 text-[14px] text-s-ink-3">.{root}</span>
      </div>
      {msg && (
        <p className={`text-[13px] ${usable ? "text-s-free" : "text-s-danger"}`} role="status">
          {msg}
        </p>
      )}
      {!noAddress && (
        <label className="flex items-start gap-2 text-[13px] text-s-ink-2">
          <input type="checkbox" checked={keepOld} onChange={(e) => setKeepOld(e.target.checked)} className="mt-0.5 h-4 w-4" />
          <span>Garder l&apos;ancienne adresse comme redirection (les liens déjà diffusés continuent de marcher). Décochez pour la rendre libre tout de suite, par exemple si quelqu&apos;un d&apos;autre doit la recevoir.</span>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <SButton
          variant="primary"
          disabled={busy || !usable}
          onClick={() =>
            send(
              { slug, keepOld },
              {
                title: `Donner l'adresse ${slug}.${root} à ${r.name} ?`,
                body: `${noAddress ? "" : keepOld ? `L'ancienne adresse (${r.slug}) redirigera vers la nouvelle. ` : `L'ancienne adresse (${r.slug}) sera libre pour tout le monde. `}Les QR codes et cartes NFC ne changent pas. Le restaurateur est prévenu.`,
                confirmLabel: "Changer l'adresse",
              },
              "Adresse mise à jour"
            )
          }
        >
          {noAddress ? "Donner une adresse" : "Changer l'adresse"}
        </SButton>
        {!noAddress && (
          <SButton
            variant="danger"
            disabled={busy}
            onClick={() =>
              send(
                { action: "release" },
                {
                  title: `Retirer l'adresse de ${r.name} ?`,
                  body: `L'adresse ${r.slug} (et ses anciennes adresses) devient libre pour tout le monde. Le restaurant ne sera plus joignable par son nom tant que vous ne lui en donnez pas une nouvelle. Ses QR codes et cartes NFC continuent de marcher. Le restaurateur est prévenu.`,
                  confirmLabel: "Retirer",
                  danger: true,
                },
                "Adresse retirée"
              )
            }
          >
            Retirer l&apos;adresse
          </SButton>
        )}
      </div>
    </div>
  );
}
