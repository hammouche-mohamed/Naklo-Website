"use client";

import { useEffect, useRef } from "react";

const FRAMES = 33; // keep in step with scripts/render-stand-frames.mjs
const PERIOD = 9000; // ms for one full sway, left to right and back
const MAX_CACHED_FRAMES = 3;
const src = (ground: string, i: number) => `/assets/objects/product-render/spin/${ground}-${String(i).padStart(2, "0")}.webp`;

/**
 * The table stand turning by itself on phones: ready-made pictures of the 3D model drawn on a canvas.
 * Phones get this in place of the live 3D, which stutters or stays still on many of them.
 * It rests while off screen, and shows one still picture when the visitor asked for reduced motion.
 */
export default function StandSpin({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mid = (FRAMES - 1) / 2;
    const pictures = new Map<number, { bitmap: ImageBitmap; used: number }>();
    const loading = new Map<number, AbortController>();
    const failed = new Set<number>();
    let ready = false;
    let intersecting = false;
    let visible = false;
    let raf = 0;
    let clock = 0;
    let last = 0;
    let run = 0;
    let use = 0;
    let position = mid;
    let loadedGround: string | null = null;

    const trim = () => {
      const first = Math.floor(position);
      const keep = new Set([first, Math.min(first + 1, FRAMES - 1)]);
      while (pictures.size > MAX_CACHED_FRAMES) {
        let oldest: number | null = null;
        let used = Infinity;
        for (const [index, picture] of pictures) {
          if (!keep.has(index) && picture.used < used) {
            oldest = index;
            used = picture.used;
          }
        }
        if (oldest === null) return;
        pictures.get(oldest)?.bitmap.close();
        pictures.delete(oldest);
      }
    };

    const releaseFrames = () => {
      loading.forEach((controller) => controller.abort());
      loading.clear();
      pictures.forEach(({ bitmap }) => bitmap.close());
      pictures.clear();
      failed.clear();
    };

    const requestFrame = (index: number, mine: number) => {
      const cached = pictures.get(index);
      if (cached) {
        cached.used = ++use;
        return cached.bitmap;
      }
      if (!loading.has(index) && !failed.has(index) && loading.size < MAX_CACHED_FRAMES) {
        const controller = new AbortController();
        loading.set(index, controller);
        void fetch(src(loadedGround!, index), { signal: controller.signal })
          .then((response) => {
            if (!response.ok) throw new Error(`Stand frame request failed: ${response.status}`);
            return response.blob();
          })
          .then((blob) => createImageBitmap(blob))
          .then((bitmap) => {
            if (mine !== run || !visible) {
              bitmap.close();
              return;
            }
            pictures.set(index, { bitmap, used: ++use });
            if (index === mid) ready = true;
            trim();
            draw(position);
            start();
          })
          .catch(() => {
            if (mine === run && !controller.signal.aborted) failed.add(index);
          })
          .finally(() => {
            if (loading.get(index) === controller) loading.delete(index);
          });
      }
      return null;
    };

    const draw = (pos: number) => {
      position = pos;
      const a = Math.floor(pos);
      const first = requestFrame(a, run);
      const next = !still && a < FRAMES - 1 ? requestFrame(a + 1, run) : null;
      if (!first) return;
      if (canvas.width !== first.width) {
        canvas.width = first.width;
        canvas.height = first.height;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.drawImage(first, 0, 0);
      // blend toward the next angle so the motion has no steps
      if (next && pos > a) {
        ctx.globalAlpha = pos - a;
        ctx.drawImage(next, 0, 0);
      }
      trim();
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible) return;
      clock += last ? Math.min(now - last, 100) : 0;
      last = now;
      draw(mid + mid * Math.sin((clock / PERIOD) * 2 * Math.PI));
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (ready && visible && !still && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    const load = () => {
      const ground = document.documentElement.classList.contains("dark") ? "dark" : "light";
      if (ground === loadedGround && (ready || loading.has(mid))) return;
      run++;
      releaseFrames();
      loadedGround = ground;
      ready = false;
      clock = 0;
      last = 0;
      position = mid;
      draw(mid);
    };

    const seen = new IntersectionObserver((e) => {
      intersecting = e[e.length - 1].isIntersecting;
      updateVisibility();
    });
    seen.observe(canvas);
    const theme = new MutationObserver(() => {
      const ground = document.documentElement.classList.contains("dark") ? "dark" : "light";
      if (ground !== loadedGround) {
        loadedGround = null;
        if (visible) load();
      }
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const updateVisibility = () => {
      const next = intersecting && document.visibilityState === "visible";
      if (next === visible) return;
      visible = next;
      if (visible) {
        load();
        return;
      }
      cancelAnimationFrame(raf);
      raf = 0;
      ready = false;
      run++;
      loadedGround = null;
      releaseFrames();
    };
    const onVisibilityChange = () => updateVisibility();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      run++;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      seen.disconnect();
      theme.disconnect();
      releaseFrames();
    };
  }, []);

  return (
    <div className={className} role="img" aria-label="Naklo QR table stand">
      <canvas ref={ref} width={600} height={760} className="absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}
