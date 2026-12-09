"use client";

import { useEffect, useRef } from "react";

const FRAMES = 33; // keep in step with scripts/render-stand-frames.mjs
const PERIOD = 9000; // ms for one full sway, left to right and back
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
    let pictures: HTMLImageElement[] = [];
    let ready = false;
    let visible = true;
    let raf = 0;
    let clock = 0;
    let last = 0;
    let run = 0; // a theme change starts a new load; older ones are ignored

    const draw = (pos: number) => {
      const a = Math.floor(pos);
      const first = pictures[a];
      if (!first?.complete || !first.naturalWidth) return;
      if (canvas.width !== first.naturalWidth) {
        canvas.width = first.naturalWidth;
        canvas.height = first.naturalHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.drawImage(first, 0, 0);
      // blend toward the next angle so the motion has no steps
      const next = pictures[a + 1];
      if (next && pos > a) {
        ctx.globalAlpha = pos - a;
        ctx.drawImage(next, 0, 0);
      }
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
      const mine = ++run;
      const ground = document.documentElement.classList.contains("dark") ? "dark" : "light";
      const make = (i: number) => {
        const img = new Image();
        img.src = src(ground, i);
        return img;
      };
      // the middle picture first, so the stand is there at once; the others follow
      const first = make(mid);
      first
        .decode()
        .then(() => {
          if (mine !== run) return;
          pictures = [];
          pictures[mid] = first;
          draw(mid);
          if (still) return;
          const all = Array.from({ length: FRAMES }, (_, i) => (i === mid ? first : make(i)));
          return Promise.all(all.map((p) => p.decode())).then(() => {
            if (mine !== run) return;
            pictures = all;
            ready = true;
            start();
          });
        })
        .catch(() => {}); // a lost picture leaves the stand still
    };

    const seen = new IntersectionObserver((e) => {
      visible = e[e.length - 1].isIntersecting;
      start();
    });
    seen.observe(canvas);
    const theme = new MutationObserver(() => {
      ready = false;
      load();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    load();

    return () => {
      run++;
      cancelAnimationFrame(raf);
      seen.disconnect();
      theme.disconnect();
    };
  }, []);

  return (
    <div className={className} role="img" aria-label="Naklo QR table stand">
      <canvas ref={ref} width={600} height={760} className="absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}
