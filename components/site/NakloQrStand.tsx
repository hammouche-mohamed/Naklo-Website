"use client";

import { useEffect, useMemo, useRef } from "react";

const QR_MATRIX = [
  "1111111000110000101111111",
  "1000001000000101001000001",
  "1011101011010010101011101",
  "1011101010100110001011101",
  "1011101010010100001011101",
  "1000001010010111001000001",
  "1111111010101010101111111",
  "0000000011011011000000000",
  "1011111000111111101111100",
  "1011010010010100100100010",
  "0011011111001011001011011",
  "1111100110101011011110001",
  "0010001001110001111010111",
  "1000000111101100100101010",
  "1011011001000111100111011",
  "1001010110001101010110001",
  "1010111100001011111110100",
  "0000000011100001100011000",
  "1111111001111000101010111",
  "1000001011110010100011001",
  "1011101011110001111110111",
  "1011101011001110111011111",
  "1011101010100110100001101",
  "1000001001001101110111001",
  "1111111011001010001111111",
];

const SPARKS = [
  { left: "16%", top: "74%", delay: "0s", dur: "4.6s", size: 5 },
  { left: "24%", top: "60%", delay: "0.7s", dur: "5.2s", size: 4 },
  { left: "12%", top: "48%", delay: "1.4s", dur: "4.9s", size: 6 },
  { left: "29%", top: "80%", delay: "2.1s", dur: "5.5s", size: 4 },
  { left: "72%", top: "72%", delay: "0.4s", dur: "4.8s", size: 5 },
  { left: "80%", top: "56%", delay: "1.1s", dur: "5.4s", size: 4 },
  { left: "86%", top: "76%", delay: "1.8s", dur: "4.4s", size: 6 },
  { left: "66%", top: "82%", delay: "2.6s", dur: "5.1s", size: 4 },
  { left: "38%", top: "24%", delay: "0.9s", dur: "4.7s", size: 4 },
  { left: "62%", top: "20%", delay: "1.9s", dur: "5.3s", size: 5 },
  { left: "20%", top: "30%", delay: "2.8s", dur: "5.0s", size: 4 },
  { left: "78%", top: "34%", delay: "3.2s", dur: "4.5s", size: 4 },
];

const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function QrSvgPattern() {
  const path = useMemo(() => {
    const parts: string[] = [];
    QR_MATRIX.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === "1") parts.push(`M${x} ${y}h1v1h-1z`);
      }
    });
    return parts.join("");
  }, []);

  return (
    <svg viewBox="0 0 25 25" className="h-full w-full" shapeRendering="crispEdges" aria-hidden="true">
      <path d={path} fill="#000000" />
    </svg>
  );
}

/**
 * Lightweight pure-CSS 3D Naklo QR table stand (zero WebGL / zero heavy GPU shaders).
 * - On PCs (fine pointer): smoothly follows the cursor inside `[data-stand-stage]` and spins 360° on click.
 * - On phones / low-GPU devices: continuously sways & animates with minimal CPU/battery usage.
 */
export default function NakloQrStand({ className = "" }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const rig = rigRef.current;
    if (!box || !rig) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasCursor = window.matchMedia("(pointer: fine) and (hover: hover)").matches;
    const target = (box.closest("[data-stand-stage]") as HTMLElement | null) ?? box;

    let px = 0;
    let py = 0;
    let inside = false;
    let last = -1e9;

    const onMove = (e: PointerEvent) => {
      if (!hasCursor) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      px = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      py = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      inside = true;
      last = performance.now();
    };
    const onLeave = () => {
      inside = false;
    };

    if (hasCursor) {
      target.addEventListener("pointermove", onMove, { passive: true });
      target.addEventListener("pointerdown", onMove, { passive: true });
      target.addEventListener("pointerleave", onLeave, { passive: true });
    }

    let spinStart = -1e9;
    let downX = 0;
    let downY = 0;
    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      const now = performance.now();
      if (!calm && now - spinStart > 1300 && Math.hypot(e.clientX - downX, e.clientY - downY) < 8) {
        spinStart = now;
      }
    };
    box.addEventListener("pointerdown", onDown);
    box.addEventListener("pointerup", onUp);

    let yaw = -22;
    let pitch = -4;
    let scale = 1;
    let baseScale = 1;
    let raf = 0;
    let inView = true;
    let t0: number | null = null;

    const updateBaseScale = () => {
      const w = window.innerWidth;
      const h = box.clientHeight || 400;
      const wanted = w >= 1280 ? 1.32 : w >= 1024 ? 1.24 : w >= 768 ? 1.12 : 1;
      const maxFit = Math.max(1, (h * 0.86) / 316);
      baseScale = Math.min(wanted, maxFit);
    };
    updateBaseScale();
    const ro = new ResizeObserver(updateBaseScale);
    ro.observe(box);

    const draw = (t: number) => {
      if (t0 === null) t0 = t;
      const s = (t - t0) / 1000;
      const intro = calm ? 1 : easeOutCubic(s / 1.4);
      const idle = !hasCursor || !inside || t - last > 2500;

      const targetYaw = idle ? (calm ? -22 : Math.sin(t / 1300) * 32) : px * 42;
      const targetPitch = idle ? -4 : -4 - py * 10;

      yaw += (targetYaw - yaw) * 0.08;
      pitch += (targetPitch - pitch) * 0.08;
      scale += ((idle ? 1 : 1.04) - scale) * 0.07;

      const spinK = easeOutCubic((t - spinStart) / 1300);
      const extraSpin = spinK < 1 ? spinK * 360 : 0;
      const introSpin = (1 - intro) * -220;
      const bob = calm ? 0 : Math.sin(t / 900) * 6;
      const introDrop = (1 - intro) * -28;

      rig.style.transform = `translate3d(0, ${(bob + introDrop).toFixed(2)}px, 0) scale(${(baseScale * scale * (0.76 + 0.24 * intro)).toFixed(4)}) rotateX(${pitch.toFixed(2)}deg) rotateY(${(yaw + extraSpin + introSpin).toFixed(2)}deg)`;

      if (inView && document.visibilityState === "visible") {
        raf = requestAnimationFrame(draw);
      } else {
        raf = 0;
      }
    };

    const sync = () => {
      const shouldRun = inView && document.visibilityState === "visible";
      if (shouldRun && !raf) raf = requestAnimationFrame(draw);
      if (!shouldRun && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[entries.length - 1]?.isIntersecting ?? true;
        sync();
      },
      { threshold: 0.01 }
    );
    io.observe(box);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      if (hasCursor) {
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerdown", onMove);
        target.removeEventListener("pointerleave", onLeave);
      }
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("pointerup", onUp);
    };
  }, []);

  const woodFront = {
    background:
      "repeating-linear-gradient(2deg, #d7ae6a 0px, #d7ae6a 5px, #c69650 6px, #e3c284 9px, #d7ae6a 13px)",
  };
  const woodSide = {
    background:
      "repeating-linear-gradient(-3deg, #be8f4a 0px, #be8f4a 5px, #aa7a38 6px, #d0a45e 9px, #be8f4a 13px)",
  };
  const woodTop = {
    background:
      "repeating-radial-gradient(ellipse at 25% 50%, rgba(163,112,56,0.28) 0px, transparent 5px, rgba(255,232,180,0.4) 8px, transparent 13px), linear-gradient(135deg, #e7c88d, #d3a65e)",
  };

  return (
    <div
      ref={boxRef}
      className={`relative grid cursor-pointer select-none place-items-center overflow-hidden ${className}`}
      role="img"
      aria-label="Naklo QR table stand"
      style={{ perspective: "1050px" }}
    >
      <style>{`
        @keyframes naklo-scan {
          0% { transform: translateY(0); opacity: 0; }
          10% { opacity: 1; }
          48% { transform: translateY(120px); opacity: 1; }
          56% { transform: translateY(120px); opacity: 0; }
          100% { transform: translateY(0); opacity: 0; }
        }
        @keyframes naklo-ring {
          0% { transform: rotateX(90deg) scale(0.68); opacity: 0; }
          18% { opacity: 0.42; }
          100% { transform: rotateX(90deg) scale(1.48); opacity: 0; }
        }
        @keyframes naklo-spark {
          0% { transform: translate3d(0, 14px, 0) scale(0.6); opacity: 0; }
          25% { opacity: 0.85; }
          75% { opacity: 0.55; }
          100% { transform: translate3d(0, -48px, 0) scale(1.1); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .naklo-anim { animation: none !important; opacity: 0 !important; }
        }
      `}</style>

      {/* Ambient golden sparks */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {SPARKS.map((sp, i) => (
          <span
            key={i}
            className="naklo-anim absolute rounded-full"
            style={{
              left: sp.left,
              top: sp.top,
              width: sp.size,
              height: sp.size,
              background: "radial-gradient(circle, #fff 0%, #f5d287 40%, rgba(214,165,70,0) 100%)",
              animation: `naklo-spark ${sp.dur} ease-in-out ${sp.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* 3D rig */}
      <div
        ref={rigRef}
        className="relative"
        style={{
          width: 240,
          height: 316,
          transformStyle: "preserve-3d",
          willChange: "transform",
          transform: "rotateX(-4deg) rotateY(-22deg)",
        }}
      >
        {/* Floor rings */}
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            aria-hidden="true"
            className="naklo-anim pointer-events-none absolute left-1/2 top-[292px] h-[196px] w-[196px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c59b4b]"
            style={{
              animation: `naklo-ring 3.2s linear ${i * 1.06}s infinite`,
            }}
          />
        ))}

        {/* Soft floor shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[298px] h-[96px] w-[236px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/15 blur-md"
          style={{ transform: "rotateX(90deg)" }}
        />

        {/* ── White QR plate (3D slab: 184 × 268 × 10) ── */}
        <div
          className="absolute left-[28px] top-[14px] h-[268px] w-[184px]"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Front face */}
          <div
            className="absolute inset-0 flex flex-col items-center rounded-[10px] border border-[#e5dfd5] bg-white px-5 pt-7 pb-6 shadow-[inset_0_1px_0_#fff]"
            style={{ transform: "translateZ(5px)", backfaceVisibility: "hidden" }}
          >
            <div className="relative h-[136px] w-[136px]">
              <QrSvgPattern />
              <span
                aria-hidden="true"
                className="naklo-anim pointer-events-none absolute -inset-x-2 top-0 h-4 rounded-full"
                style={{
                  background:
                    "linear-gradient(to bottom, rgba(214,165,70,0), rgba(214,165,70,0.78), rgba(214,165,70,0))",
                  animation: "naklo-scan 3.4s ease-in-out 1.2s infinite",
                }}
              />
            </div>
            <div
              className="mt-auto h-[15px] w-[108px] rounded-[3px] shadow-[0_2px_4px_rgba(0,0,0,0.18)]"
              style={{
                background: "linear-gradient(135deg, #b88a38 0%, #f0d082 48%, #a67a2c 100%)",
              }}
            />
          </div>

          {/* Back face */}
          <div
            className="absolute inset-0 flex flex-col items-center rounded-[10px] border border-[#e5dfd5] bg-white px-5 pt-7 pb-6"
            style={{ transform: "rotateY(180deg) translateZ(5px)", backfaceVisibility: "hidden" }}
          >
            <div className="h-[136px] w-[136px]">
              <QrSvgPattern />
            </div>
            <div
              className="mt-auto h-[15px] w-[108px] rounded-[3px] shadow-[0_2px_4px_rgba(0,0,0,0.18)]"
              style={{
                background: "linear-gradient(135deg, #b88a38 0%, #f0d082 48%, #a67a2c 100%)",
              }}
            />
          </div>

          {/* Plate thickness edges */}
          <div
            aria-hidden="true"
            className="absolute right-[-5px] top-[2px] h-[264px] w-[10px] rounded-[2px] bg-[#dedad2]"
            style={{ transform: "rotateY(90deg)" }}
          />
          <div
            aria-hidden="true"
            className="absolute left-[-5px] top-[2px] h-[264px] w-[10px] rounded-[2px] bg-[#d4cfc6]"
            style={{ transform: "rotateY(-90deg)" }}
          />
          <div
            aria-hidden="true"
            className="absolute left-[2px] top-[-5px] h-[10px] w-[180px] rounded-[2px] bg-[#ebe8e2]"
            style={{ transform: "rotateX(90deg)" }}
          />
        </div>

        {/* ── Wooden base (3D block: 236 × 34 × 94) ── */}
        <div
          className="absolute left-[2px] top-[266px] h-[34px] w-[236px]"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Top face */}
          <div
            className="absolute left-0 top-[-47px] h-[94px] w-[236px] rounded-[8px] border border-[#b98b47]/40"
            style={{ ...woodTop, transform: "rotateX(90deg)" }}
          >
            {/* Dark plate slot */}
            <div className="mx-auto mt-[39px] h-[16px] w-[192px] rounded-[3px] bg-[#211a14] shadow-inner" />
          </div>
          {/* Front face */}
          <div
            className="absolute inset-0 rounded-[7px] border-t border-[#f3d9a3]/60"
            style={{ ...woodFront, transform: "translateZ(47px)" }}
          />
          {/* Back face */}
          <div
            className="absolute inset-0 rounded-[7px]"
            style={{ ...woodFront, transform: "rotateY(180deg) translateZ(47px)" }}
          />
          {/* Right face */}
          <div
            className="absolute right-[-47px] top-0 h-[34px] w-[94px] rounded-[7px]"
            style={{ ...woodSide, transform: "rotateY(90deg)" }}
          />
          {/* Left face */}
          <div
            className="absolute left-[-47px] top-0 h-[34px] w-[94px] rounded-[7px]"
            style={{ ...woodSide, transform: "rotateY(-90deg)" }}
          />
        </div>
      </div>
    </div>
  );
}
