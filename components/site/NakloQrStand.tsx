"use client";

import { useEffect, useRef } from "react";
import * as T from "three";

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

const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function makeCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx, w, h);
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Interactive 3D Naklo QR table stand (Three.js).
 * - On PCs (fine pointer): follows the cursor and spins 360° on click.
 * - On phones / touch devices (no cursor): continuously sways and animates.
 */
export default function NakloQrStand({ className = "" }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "pan-y";
    box.appendChild(renderer.domElement);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 100);
    scene.add(new T.HemisphereLight(0xffffff, 0xeadec9, 2.2));

    const light = new T.DirectionalLight(0xffffff, 1.6);
    light.position.set(-3, 7, 5);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.radius = 6;
    scene.add(light);

    const group = new T.Group();
    scene.add(group);

    const geometries: T.BufferGeometry[] = [];
    const materials: T.Material[] = [];
    const textures: T.Texture[] = [];

    const slab = (w: number, h: number, d: number, r: number, b: number, mat: T.Material) => {
      const s = new T.Shape();
      const x = w / 2 - b;
      const y = h / 2 - b;
      s.moveTo(-x + r, -y);
      s.lineTo(x - r, -y);
      s.quadraticCurveTo(x, -y, x, -y + r);
      s.lineTo(x, y - r);
      s.quadraticCurveTo(x, y, x - r, y);
      s.lineTo(-x + r, y);
      s.quadraticCurveTo(-x, y, -x, y - r);
      s.lineTo(-x, -y + r);
      s.quadraticCurveTo(-x, -y, -x + r, -y);
      const g = new T.ExtrudeGeometry(s, {
        depth: d - 2 * b,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 5,
        curveSegments: 10,
      });
      g.translate(0, 0, -(d - 2 * b) / 2);
      geometries.push(g);
      materials.push(mat);
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };

    const wood = makeCanvasTexture(1024, 1024, (c, w, h) => {
      c.fillStyle = "#dcb777";
      c.fillRect(0, 0, w, h);
      for (let i = -10; i < 90; i++) {
        c.strokeStyle = i % 3 ? "rgba(163,112,56,.28)" : "rgba(255,232,180,.5)";
        c.lineWidth = 3 + (((i * 7) % 11) + 11) % 11;
        c.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = i * 14 + 28 * Math.sin(x / 90 + i / 7) + 14 * Math.sin(x / 37 + i / 3);
          if (x) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
      }
    });
    wood.wrapS = wood.wrapT = T.RepeatWrapping;
    wood.repeat.set(0.42, 0.9);
    wood.offset.set(0.5, 0.5);
    textures.push(wood);

    const base = slab(
      3.3,
      1.6,
      0.5,
      0.12,
      0.08,
      new T.MeshStandardMaterial({ map: wood, roughness: 0.6 })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.25;
    base.receiveShadow = true;

    const slotGeo = new T.BoxGeometry(2.68, 0.02, 0.24);
    const slotMat = new T.MeshBasicMaterial({ color: 0x211a14 });
    geometries.push(slotGeo);
    materials.push(slotMat);
    const slot = new T.Mesh(slotGeo, slotMat);
    slot.position.y = 0.501;
    group.add(slot);

    slab(
      2.55,
      3.9,
      0.13,
      0.04,
      0.025,
      new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, emissive: 0x181818 })
    ).position.y = 2.43;

    const qr = makeCanvasTexture(1000, 1000, (c) => {
      const n = QR_MATRIX.length;
      const u = 1000 / n;
      c.fillStyle = "#000000";
      QR_MATRIX.forEach((r, y) =>
        [...r].forEach((v, x) => {
          if (v === "1") c.fillRect(Math.floor(x * u), Math.floor(y * u), Math.ceil(u), Math.ceil(u));
        })
      );
    });
    textures.push(qr);

    for (const s of [1, -1]) {
      const qrGeo = new T.PlaneGeometry(1.9, 1.9);
      const qrMat = new T.MeshBasicMaterial({ map: qr, transparent: true, toneMapped: false });
      geometries.push(qrGeo);
      materials.push(qrMat);
      const p = new T.Mesh(qrGeo, qrMat);
      p.position.set(0, 3.02, s * 0.068);
      if (s < 0) p.rotation.y = Math.PI;
      group.add(p);

      const barGeo = new T.BoxGeometry(1.5, 0.22, 0.04);
      const barMat = new T.MeshStandardMaterial({
        color: 0xd4a44d,
        roughness: 0.35,
        metalness: 0.35,
        emissive: 0x3b2807,
      });
      geometries.push(barGeo);
      materials.push(barMat);
      const bar = new T.Mesh(barGeo, barMat);
      bar.position.set(0, 1.21, s * 0.08);
      group.add(bar);
    }

    const floorGeo = new T.PlaneGeometry(30, 30);
    const floorMat = new T.ShadowMaterial({ opacity: 0.13 });
    geometries.push(floorGeo);
    materials.push(floorMat);
    const floor = new T.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const resize = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const d = Math.max(11.5, 9 / camera.aspect);
      camera.position.set(0, 2.2 + d * 0.24, d);
      camera.lookAt(0, 2.15, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    resize();

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasCursor = window.matchMedia("(pointer: fine) and (hover: hover)").matches;
    const N = calm ? 0 : 1;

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

    const sg = makeCanvasTexture(8, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, "rgba(214,165,70,0)");
      g.addColorStop(0.5, "rgba(214,165,70,.75)");
      g.addColorStop(1, "rgba(214,165,70,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 64);
    });
    textures.push(sg);
    const scanGeo = new T.PlaneGeometry(2.15, 0.22);
    const scanMat = new T.MeshBasicMaterial({ map: sg, transparent: true, depthWrite: false });
    geometries.push(scanGeo);
    materials.push(scanMat);
    const scan = new T.Mesh(scanGeo, scanMat);
    scan.position.z = 0.075;
    group.add(scan);

    const dot = makeCanvasTexture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.25, "rgba(255,220,140,1)");
      g.addColorStop(1, "rgba(214,165,70,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    textures.push(dot);

    const sparks = [...Array(36)].map((_, i) => {
      const mat = new T.SpriteMaterial({ map: dot, transparent: true, depthWrite: false });
      materials.push(mat);
      const p = new T.Sprite(mat);
      p.userData = { a: i * 2.4, r: 2 + (i % 5) * 0.22, y: ((i * 0.618) % 1) * 4.6, v: 0.6 + (i % 4) * 0.2 };
      p.visible = !!N;
      scene.add(p);
      return p;
    });

    const rings = [0, 1, 2].map(() => {
      const geo = new T.RingGeometry(1.95, 1.98, 80);
      const mat = new T.MeshBasicMaterial({ color: 0xc59b4b, transparent: true, depthWrite: false });
      geometries.push(geo);
      materials.push(mat);
      const r = new T.Mesh(geo, mat);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.01;
      r.visible = !!N;
      scene.add(r);
      return r;
    });

    let spin = -1e9;
    let grow = 1;
    let down = [0, 0];
    const onPointerDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    const onPointerUp = (e: PointerEvent) => {
      const n = performance.now();
      if (N && n - spin > 1400 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) {
        spin = n;
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    let yaw = -0.4;
    let pitch = 0;
    let t0: number | null = null;

    renderer.setAnimationLoop((t) => {
      if (t0 === null) t0 = t;
      const s = (t - t0) / 1000;
      const i = N ? easeOutCubic(s / 1.8) : 1;
      const idle = !hasCursor || !inside || t - last > 2500;
      const ty = idle ? (calm ? -0.4 : Math.sin(t / 1300) * 0.65) : px * 0.85;
      const tp = idle ? 0 : py * 0.16;
      yaw += (ty - yaw) * 0.07;
      pitch += (tp - pitch) * 0.07;
      const k = easeOutCubic((t - spin) / 1400);
      group.rotation.set(pitch, yaw + (k < 1 ? k * Math.PI * 2 : 0) - (1 - i) * Math.PI * 2, 0);
      grow += ((idle ? 1 : 1.04) - grow) * 0.06;
      group.scale.setScalar(grow * (0.6 + 0.4 * i));

      const c = (s % 3.5) / 1.6;
      scan.visible = !!N && s > 1.8 && c < 1;
      scan.position.y = 4.05 - c * 2.05;

      sparks.forEach((p) => {
        const u = p.userData as { a: number; r: number; y: number; v: number };
        const a = u.a + s * 0.18 * u.v;
        const y = (u.y + s * 0.22 * u.v) % 4.6;
        p.position.set(Math.cos(a) * u.r, y, Math.sin(a) * u.r * 0.6);
        p.scale.setScalar(0.09 + 0.05 * Math.sin(s * 3 + u.a));
        p.material.opacity = Math.sin((y / 4.6) * Math.PI) * i;
      });

      rings.forEach((r, j) => {
        const q = (s / 3 + j / 3) % 1;
        r.scale.setScalar(0.7 + q * 0.8);
        (r.material as T.MeshBasicMaterial).opacity = (1 - q) * 0.45 * Math.min(1, q * 5);
      });

      group.position.y = 0.12 + (calm ? 0 : Math.sin(t / 900) * 0.07) + (1 - i) * 2;
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      if (hasCursor) {
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerdown", onMove);
        target.removeEventListener("pointerleave", onLeave);
      }
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tex) => tex.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={boxRef} className={className} role="img" aria-label="Naklo QR table stand" />;
}
