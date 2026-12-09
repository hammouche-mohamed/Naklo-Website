/**
 * Pictures of the 3D table stand at each angle of its sway, for phones (components/site/StandSpin.tsx plays them).
 * Run again only if the stand model (public/assets/objects/product-render/specs/naklo-stand.json) or its colours change.
 *
 *   npm run build && npx next start -p 3100      (in another terminal)
 *   node scripts/render-stand-frames.mjs
 *
 * Needs Microsoft Edge or Chrome (set BROWSER=path if it is not in the usual place) and a working graphics card.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const SITE = process.env.SITE || "http://localhost:3100";
const BROWSER = process.env.BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const OUT = "public/assets/objects/product-render/spin";
const FRAMES = 33; // from -amplitude to +amplitude; keep in step with StandSpin.tsx
const W = 300, H = 380, SCALE = 2; // each picture is 600 x 760
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "stand-"));
const browser = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9391", `--user-data-dir=${profile}`, "--enable-gpu", "--ignore-gpu-blocklist", "about:blank"], { stdio: "ignore" });
await wait(4000);
const tabs = await (await fetch("http://localhost:9391/json")).json();
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.(d); pending.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const run = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "page error");
  return r.result.result.value;
};

try {
  await send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 800, deviceScaleFactor: SCALE, mobile: false });
  fs.mkdirSync(OUT, { recursive: true });

  for (const [ground, bg, ink] of [["dark", "#100e0c", "#f3ece2"], ["light", "#f7f3ec", "#17130f"]]) {
    // a fresh page each time: the renderer lets only one turning object per page hold the graphics context
    await send("Page.navigate", { url: `${SITE}/terms` });
    await wait(3000);
    await run(`(async () => {
      const { loadProduct } = await import('/assets/objects/product-render/build.js');
      document.body.innerHTML = '<div id="f" style="width:${W}px;height:${H}px;position:relative"></div>';
      const product = await loadProduct(new URL('/assets/objects/product-render/specs/naklo-stand.json', location.href).href);
      window.stand = product.mount(document.getElementById('f'), { place: 'hero', view: 'three-quarter', color: 'bronze', mode: 'live',
        params: { turn: 1, interactive: 0 }, palette: { bg: '${bg}', surface: '${bg}', ink: '${ink}', accent: '#ea580c' } });
      await window.stand.ready();
    })()`);
    await wait(1500);
    for (let i = 0; i < FRAMES; i++) {
      const x = (i / (FRAMES - 1)) * 2 - 1; // -1 .. 1 of the swing
      const t = ((Math.asin(x) / (2 * Math.PI) + 1) % 1) * 20; // 20 s = the model's own period
      const url = await run(`(window.stand.pose({ t: ${t} }), window.stand.snapshot())`);
      if (!url) throw new Error("no picture: is WebGL available?");
      await sharp(Buffer.from(url.split(",")[1], "base64"))
        .resize(W * SCALE, H * SCALE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 78, alphaQuality: 85 })
        .toFile(`${OUT}/${ground}-${String(i).padStart(2, "0")}.webp`);
    }
    console.log(`${ground}: ${FRAMES} pictures`);
  }
} finally {
  ws.close();
  browser.kill();
}
