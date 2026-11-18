"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/staff/ui";

/** Downscale in the browser so a 4 MB phone photo is stored as a ~100-300 KB WebP (photos live in the database, so every KB counts). */
async function shrink(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  // a lower quality step by step until it is small enough (400 KB), never below a still-readable 0.55
  let out: Blob | null = null;
  for (const q of [0.82, 0.72, 0.62, 0.55]) {
    out = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", q));
    if (out && out.size <= 400 * 1024) break;
  }
  return out && out.size < file.size ? out : file;
}

export async function uploadImage(file: File): Promise<string> {
  const blob = await shrink(file);
  const fd = new FormData();
  fd.append("file", new File([blob], blob.type === "image/webp" ? "image.webp" : file.name, { type: blob.type }));
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data.url as string;
}

export default function ImagePicker({
  value,
  onChange,
  label,
  hint,
  aspect = "aspect-[4/3]",
  labels,
  onError,
}: {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  label: string;
  hint?: string;
  aspect?: string;
  labels: { change: string; remove: string };
  onError?: (msg: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      onChange(await uploadImage(f));
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <p className="mb-1.5 text-[13px] text-s-ink-2">{label}</p>
      <div
        className={`relative overflow-hidden rounded-[12px] border border-dashed border-s-line-strong bg-s-bg ${aspect}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        {value ? (
          <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[13px] text-s-ink-3 hover:bg-s-hover">
            <Icon name="add_photo_alternate" size={28} />
            {labels.change}
          </button>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-s-bg/70" aria-live="polite">
            <Icon name="progress_activity" size={24} className="animate-spin" />
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} className="text-[13px] text-s-accent hover:underline" disabled={busy}>
          {labels.change}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-[13px] text-s-ink-3 hover:text-s-danger">
            {labels.remove}
          </button>
        )}
        {hint && <span className="ms-auto text-[11px] text-s-ink-3">{hint}</span>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
