"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { QrSvg, downloadQrPng, downloadQrSvg } from "@/components/admin/Qr";
import { useConfirm } from "@/lib/confirm";
import { fieldCls } from "@/components/admin-panel/FilterBar";
import { publicOrigin } from "@/lib/publicUrl";
import { qrCodeProblem } from "@/lib/qrCode";
import KitTasksCard from "@/components/admin-panel/KitTasksCard";

interface TableRow {
  id: string;
  number: string;
  qrCode: string | null;
  activation: string;
  key: string;
}
const link = (key: string) => `${publicOrigin()}/scan/${key}`;

/** QR codes / NFC links of a restaurant's tables: only the platform can replace them. You type the code, the link and QR are made from it. */
export default function QrIssueTab({ restaurants, onKits }: { restaurants: { id: string; name: string }[]; onKits?: (n: number) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [rid, setRid] = useState("");
  const [data, setData] = useState<{ restaurant: { name: string; slug: string }; spare: { key: string; issued: boolean }[]; tables: TableRow[] } | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (id: string) => {
    if (!id) return setData(null);
    const r = await fetch(`/api/admin-panel/qr?restaurantId=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (r.ok) setData(await r.json());
  }, []);
  useEffect(() => {
    load(rid);
    setCodes({});
  }, [rid, load]);

  const replace = async (t: TableRow) => {
    const code = (codes[t.id] ?? "").trim().toLowerCase();
    if (!(await confirm({ title: `Remplacer le QR de la table ${t.number} ?`, body: `Le nouveau lien sera ${link(code)}. L'ancien lien (${link(t.key)}) ne fonctionnera plus : le support déjà imprimé ou la carte NFC avec l'ancien code devra être remplacé. Le restaurateur est prévenu.`, confirmLabel: "Remplacer", danger: true }))) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin-panel/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tableId: t.id, code }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Erreur");
      toast.show(`Table ${t.number} : nouveau QR créé`);
      setCodes((c) => ({ ...c, [t.id]: "" }));
      await load(rid);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-5 grid gap-5">
      <KitTasksCard onOpen={onKits} />
      <div className="rounded-[16px] border border-s-line bg-s-surface p-5">
        <h2 className="s-label text-s-ink-2">QR codes et cartes NFC des tables</h2>
        <p className="mt-2 text-[13px] text-s-ink-2">
          Les restaurateurs peuvent imprimer leurs QR codes mais jamais les changer. Ici, vous choisissez un restaurant, vous écrivez le code d&apos;une table, et le lien et le QR sont créés à partir de ce code. L&apos;ancien lien est supprimé.
        </p>
        <label className="mt-3 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          Restaurant
          <select value={rid} onChange={(e) => setRid(e.target.value)} className={`${fieldCls} max-w-md`}>
            <option value="">Choisir un restaurant…</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {data && (
        <div className="rounded-[16px] border border-s-line bg-s-surface">
          <h2 className="s-label border-b border-s-line px-5 py-3.5 text-s-ink-2">
            {data.restaurant.name} · {data.tables.length} table{data.tables.length > 1 ? "s" : ""} · {data.tables.filter((x) => x.qrCode).length} avec un code émis par vous
          </h2>
          {data.spare.length > 0 && (
            <p className="border-b border-s-line px-5 py-3 text-[13px] text-s-ink-2">
              Codes en attente (tables supprimées) : {data.spare.length}. Ils iront aux prochaines nouvelles tables de ce restaurant, d&apos;abord ceux que vous avez émis, puis les plus anciens :{" "}
              <span className="tabular break-all text-s-ink-3" dir="ltr">{data.spare.map((x) => x.key).join(" · ")}</span>
            </p>
          )}
          {data.tables.length === 0 ? (
            <p className="px-5 py-4 text-[13px] text-s-ink-3">Ce restaurant n&apos;a pas encore de table.</p>
          ) : (
            <ul className="divide-y divide-s-line">
              {data.tables.map((t) => {
                const typed = (codes[t.id] ?? "").trim().toLowerCase();
                const problem = typed ? qrCodeProblem(typed) : null;
                const valid = !!typed && !problem && typed !== t.key;
                return (
                  <li key={t.id} className="flex flex-wrap items-start gap-5 px-5 py-4">
                    <QrSvg value={link(t.key)} size={84} className="shrink-0 border border-s-line" />
                    <div className="min-w-0 flex-1 basis-72">
                      <p className="text-[15px] font-medium">
                        Table {t.number} <span className="ms-2 text-[12px] font-normal text-s-ink-3">{t.qrCode ? "code personnalisé" : "lien d'origine"}{t.activation === "off" ? " · désactivée (grisée)" : t.activation === "hidden" ? " · masquée (offre plus petite)" : ""}</span>
                      </p>
                      <p className="tabular mt-0.5 break-all text-[12px] text-s-ink-3" dir="ltr">
                        {link(t.key)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <SButton size="sm" onClick={() => downloadQrPng(link(t.key), `qr-${data.restaurant.slug}-table-${t.number}.png`)}>
                          <Icon name="download" size={16} />
                          PNG
                        </SButton>
                        <SButton size="sm" onClick={() => downloadQrSvg(link(t.key), `qr-${data.restaurant.slug}-table-${t.number}.svg`)}>
                          <Icon name="download" size={16} />
                          SVG
                        </SButton>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 basis-72 grow">
                      <div className="flex gap-2" dir="ltr">
                        <input aria-label={`Nouveau code pour la table ${t.number}`} value={codes[t.id] ?? ""} onChange={(e) => setCodes({ ...codes, [t.id]: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} maxLength={60} autoComplete="off" spellCheck={false} placeholder="nouveau code (à écrire)" className={`${fieldCls} min-w-0 flex-1`} />
                        <SButton variant="primary" disabled={busy || !valid} onClick={() => replace(t)}>
                          Remplacer
                        </SButton>
                      </div>
                      {typed && (
                        <div className="flex items-start gap-3 text-[12px]">
                          {valid && <QrSvg value={link(typed)} size={64} className="shrink-0 border border-s-line" />}
                          <div className="min-w-0">
                            {problem ? (
                              <p className="text-s-danger">{problem === "reserved" ? "Code réservé" : problem === "weak" ? "Trop simple : quelqu'un pourrait commander pour cette table depuis chez lui. Il faut au moins 10 caractères, dont 2 chiffres, 3 lettres et 6 caractères différents, sans caractère répété 4 fois ni suite comme 12345 ou abcde." : "6 à 60 caractères : lettres minuscules, chiffres, tirets (pas au début ni à la fin, pas de double tiret)"}</p>
                            ) : (
                              <p className="tabular break-all text-s-ink-2" dir="ltr">
                                {link(typed)}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
