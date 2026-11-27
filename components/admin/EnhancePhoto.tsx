"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";
import { BACKGROUNDS, BusyError, NoSubjectError, compose, cutOut, type BackgroundKey, type CutOut } from "@/lib/dishPhoto";

const TXT = {
  fr: {
    enhance: "Améliorer la photo",
    working: "Amélioration…",
    hint: "Place le plat sur un fond propre. Le plat lui-même ne change pas.",
    keep: "Photo à garder",
    enhanced: "Améliorée",
    original: "Originale",
    background: "Fond",
    names: { creme: "Crème", ardoise: "Ardoise", orange: "Orange" },
    check: "Vérifiez le bord de l'assiette, puis enregistrez.",
    edge: "L'assiette touche le bord de la photo : une partie est peut-être coupée.",
    download: "Télécharger",
    none: "Aucun plat n'a été trouvé sur cette photo. Prenez-en une avec l'assiette bien visible.",
    busy: "Beaucoup de photos en cours. Réessayez dans un instant.",
    failed: "L'amélioration n'a pas fonctionné. Votre photo n'a pas changé.",
  },
  en: {
    enhance: "Enhance photo",
    working: "Enhancing…",
    hint: "Puts the dish on a clean background. The dish itself does not change.",
    keep: "Photo to keep",
    enhanced: "Enhanced",
    original: "Original",
    background: "Background",
    names: { creme: "Cream", ardoise: "Slate", orange: "Orange" },
    check: "Check the edge of the plate, then save.",
    edge: "The plate touches the edge of the photo, so part of it may be cut off.",
    download: "Download",
    none: "No dish was found in this photo. Take one where the plate is clearly visible.",
    busy: "Many photos are being processed. Try again in a moment.",
    failed: "Enhancing did not work. Your photo was not changed.",
  },
  ar: {
    enhance: "تحسين الصورة",
    working: "جارٍ التحسين…",
    hint: "يضع الطبق على خلفية نظيفة. الطبق نفسه لا يتغير.",
    keep: "الصورة المعتمدة",
    enhanced: "المحسّنة",
    original: "الأصلية",
    background: "الخلفية",
    names: { creme: "كريمي", ardoise: "رمادي داكن", orange: "برتقالي" },
    check: "تحقق من حافة الطبق ثم احفظ.",
    edge: "الطبق يلامس حافة الصورة، وقد يكون جزء منه مقطوعًا.",
    download: "تنزيل",
    none: "لم يتم العثور على طبق في هذه الصورة. التقط صورة يظهر فيها الطبق بوضوح.",
    busy: "تتم معالجة صور كثيرة. أعد المحاولة بعد لحظات.",
    failed: "لم ينجح التحسين. لم تتغير صورتك.",
  },
} as const;

const LAST_KEY = "naklo-photo-bg"; // the last background chosen on this device, so a whole menu gets the same look

interface Versions {
  original: string;
  cut: CutOut;
  /** the enhanced pictures already stored, one per background tried */
  made: Partial<Record<BackgroundKey, string>>;
}

/**
 * Under a dish photo: "Enhance photo", then "Enhanced / Original". What is selected is what the dish keeps when it is saved
 * (the photo above shows it). An enhanced picture is stored only once it is chosen; whichever version no dish ends up using
 * is removed later by the photo clean-up.
 */
export default function EnhancePhoto({
  value,
  onChange,
  upload,
  onBusy,
  onError,
}: {
  value: string;
  onChange: (url: string) => void;
  upload: (photo: File) => Promise<string>;
  onBusy: (busy: boolean) => void;
  onError?: (msg: string) => void;
}) {
  const { lang } = useStaffT();
  const x = TXT[lang];
  const [versions, setVersions] = useState<Versions | null>(null);
  const [bg, setBg] = useState<BackgroundKey>("creme");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<"none" | "busy" | "failed" | null>(null);
  // the photo currently in the form: a result that arrives after it was replaced (or the form closed) is thrown away
  const current = useRef<string | null>(value);
  useEffect(() => {
    current.current = value;
    return () => {
      current.current = null;
    };
  }, [value]);

  useEffect(() => {
    try {
      const last = localStorage.getItem(LAST_KEY);
      if (last && last in BACKGROUNDS) setBg(last as BackgroundKey);
    } catch {}
  }, []);

  // the two versions belong to the photo they were made from: another photo (or another dish) starts again
  const mine = versions && (value === versions.original || Object.values(versions.made).includes(value)) ? versions : null;
  const isEnhanced = !!mine && value !== mine.original;

  useEffect(() => setProblem(null), [value]);

  const run = async (job: () => Promise<void>) => {
    setProblem(null);
    setWorking(true);
    onBusy(true);
    try {
      await job();
    } catch (e) {
      console.error("[ENHANCE_PHOTO]", e);
      if (e instanceof NoSubjectError) setProblem("none");
      else if (e instanceof BusyError) setProblem("busy");
      else {
        setProblem("failed");
        // a refusal from the upload (storage full...) carries its own explanation
        if (e instanceof Error && !e.message.startsWith("photo")) onError?.(e.message);
      }
    } finally {
      setWorking(false);
      onBusy(false);
    }
  };

  /** draws one background, stores it, and puts it in the form */
  const store = async (v: Versions, key: BackgroundKey, startedWith: string) => {
    // JPEG: browsers that cannot write WebP would otherwise send a file over the upload limit
    const blob = await new Promise<Blob | null>((r) => compose(v.cut, key).toBlob(r, "image/jpeg", 0.9));
    if (!blob) throw new Error("photo: could not draw the picture");
    const url = await upload(new File([blob], "dish.jpg", { type: "image/jpeg" }));
    if (current.current !== startedWith) return;
    setVersions({ ...v, made: { ...v.made, [key]: url } });
    onChange(url);
  };

  const enhance = () =>
    run(async () => {
      const startedWith = value;
      const res = await fetch(startedWith);
      if (!res.ok) throw new Error(`photo ${res.status}`);
      const cut = await cutOut(await res.blob());
      if (current.current !== startedWith) return;
      await store({ original: startedWith, cut, made: {} }, bg, startedWith);
    });

  const showEnhanced = (key: BackgroundKey) => {
    if (!mine) return;
    setBg(key);
    try {
      localStorage.setItem(LAST_KEY, key);
    } catch {}
    const ready = mine.made[key];
    if (ready) onChange(ready);
    else run(() => store(mine, key, value));
  };

  const choice = (on: boolean) =>
    `inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[8px] px-3 text-[13px] ${on ? "bg-s-accent-soft font-medium text-s-ink ring-1 ring-s-accent" : "text-s-ink-2 hover:bg-s-hover"}`;

  return (
    <div className="mt-3 space-y-2">
      {!mine ? (
        <>
          <button type="button" onClick={enhance} disabled={working} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-s-accent/60 bg-s-accent-soft px-3 text-[14px] font-medium hover:border-s-accent disabled:opacity-60">
            <Icon name={working ? "progress_activity" : "add_photo_alternate"} size={18} className={working ? "animate-spin" : ""} />
            {working ? x.working : x.enhance}
          </button>
          <p className="text-[12px] leading-snug text-s-ink-3">{x.hint}</p>
        </>
      ) : (
        <>
          <div className="flex gap-1 rounded-[10px] border border-s-line p-1" role="radiogroup" aria-label={x.keep}>
            <button type="button" role="radio" aria-checked={isEnhanced} disabled={working} onClick={() => showEnhanced(bg)} className={choice(isEnhanced)}>
              {isEnhanced && <Icon name="check_circle" size={16} />}
              {x.enhanced}
            </button>
            <button type="button" role="radio" aria-checked={!isEnhanced} disabled={working} onClick={() => onChange(mine.original)} className={choice(!isEnhanced)}>
              {!isEnhanced && <Icon name="check_circle" size={16} />}
              {x.original}
            </button>
          </div>
          {isEnhanced && (
            <div className="flex items-center gap-2">
              <div className="flex gap-1" role="radiogroup" aria-label={x.background}>
                {(Object.keys(BACKGROUNDS) as BackgroundKey[]).map((k) => {
                  const on = mine.made[k] === value;
                  return (
                    <button key={k} type="button" role="radio" aria-checked={on} aria-label={x.names[k]} title={x.names[k]} disabled={working} onClick={() => showEnhanced(k)} className={`grid h-10 w-10 place-items-center rounded-full border ${on ? "border-s-accent" : "border-transparent hover:border-s-line-strong"}`}>
                      <span className="h-7 w-7 rounded-full border border-s-line-strong" style={{ background: `linear-gradient(135deg, ${BACKGROUNDS[k][0]}, ${BACKGROUNDS[k][1]})` }} />
                    </button>
                  );
                })}
              </div>
              <a href={value} download="plat.webp" className="ms-auto inline-flex min-h-10 items-center gap-1 text-[12px] text-s-ink-3 underline underline-offset-2 hover:text-s-ink">
                {x.download}
              </a>
            </div>
          )}
          {isEnhanced && <p className={`text-[12px] leading-snug ${mine.cut.touchesEdge ? "text-s-danger" : "text-s-ink-3"}`}>{mine.cut.touchesEdge ? x.edge : x.check}</p>}
        </>
      )}
      {problem && (
        <p role="alert" className="text-[12px] leading-snug text-s-danger">
          {x[problem]}
        </p>
      )}
    </div>
  );
}
