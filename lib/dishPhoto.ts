/**
 * "Change the background" for dish photos. The server finds where the dish is (lib/subjectModel.ts, nothing is stored
 * there); this file draws the finished picture in the browser with plain code. The dish itself is never redrawn:
 * its pixels are the ones of the photo.
 */
const SIZE = 320; // the size of the copy the model looks at
export const OUT_W = 1200;
export const OUT_H = 900;
/** The menu crops photos to 4:3 on cards and to a square on thumbnails: the plate stays inside this box so both keep it whole. */
const FIT_W = 810;
const FIT_H = 774;

export const BACKGROUNDS = {
  creme: ["#fbf6ec", "#e6dac4"],
  ardoise: ["#3a3d42", "#17181b"],
  orange: ["#e8772e", "#9c3f0c"],
} as const;
export type BackgroundKey = keyof typeof BACKGROUNDS;

export interface CutOut {
  /** the subject alone (transparent around it), cropped to its edges */
  subject: HTMLCanvasElement;
  /** the plate reaches the border of the photo: part of it is probably missing */
  touchesEdge: boolean;
}

export class NoSubjectError extends Error {}
/** the server has too many photos to do right now (or too many were sent in a row) */
export class BusyError extends Error {}

const canvasOf = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** Keeps the main shape and anything of a comparable size; small stray patches (a glass corner, a crumb on the table) are dropped. */
function dropStrays(a: Uint8ClampedArray) {
  const label = new Int32Array(SIZE * SIZE);
  const areas: number[] = [0];
  const stack: number[] = [];
  for (let s = 0; s < a.length; s++) {
    if (a[s] <= 128 || label[s]) continue;
    const id = areas.length;
    areas.push(0);
    stack.push(s);
    label[s] = id;
    while (stack.length) {
      const i = stack.pop() as number;
      areas[id]++;
      const x = i % SIZE;
      for (const j of [x > 0 ? i - 1 : -1, x < SIZE - 1 ? i + 1 : -1, i - SIZE, i + SIZE]) {
        if (j >= 0 && j < a.length && !label[j] && a[j] > 128) {
          label[j] = id;
          stack.push(j);
        }
      }
    }
  }
  const biggest = Math.max(...areas);
  const keep = areas.map((n) => n >= biggest * 0.08);
  for (let i = 0; i < a.length; i++) if (label[i] && !keep[label[i]]) a[i] = 0;
  return biggest;
}

/** Hardens the soft border, then pulls it in by a pixel or two so no table colour stays around the plate. */
function cleanEdge(soft: Uint8ClampedArray, w: number, h: number) {
  const a = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) a[i] = ((soft[i * 4 + 3] / 255 - 0.42) / 0.4) * 255;
  const r = Math.max(1, Math.round(Math.max(w, h) / 600));
  const shrink = (src: Uint8ClampedArray, dx: number, dy: number) => {
    const out = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let min = 255;
        for (let k = -r; k <= r; k++) {
          const X = Math.min(w - 1, Math.max(0, x + k * dx));
          const Y = Math.min(h - 1, Math.max(0, y + k * dy));
          if (src[Y * w + X] < min) min = src[Y * w + X];
        }
        out[y * w + x] = min;
      }
    }
    return out;
  };
  return shrink(shrink(a, 1, 0), 0, 1);
}

export async function cutOut(source: Blob): Promise<CutOut> {
  const bmp = await createImageBitmap(source);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const photo = canvasOf(w, h);
  const pg = photo.getContext("2d", { willReadFrequently: true })!;
  pg.drawImage(bmp, 0, 0, w, h);

  const small = canvasOf(SIZE, SIZE);
  const sg = small.getContext("2d", { willReadFrequently: true })!;
  sg.drawImage(photo, 0, 0, SIZE, SIZE);
  const d = sg.getImageData(0, 0, SIZE, SIZE).data;
  // only this small 320x320 copy goes to the server
  const rgb = new Uint8Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = d[i * 4 + k];
  const res = await fetch("/api/admin/photo-background", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: rgb });
  if (res.status === 422) throw new NoSubjectError();
  if (res.status === 429 || res.status === 503) throw new BusyError();
  if (!res.ok) throw new Error(`photo background ${res.status}`);
  const map = new Uint8ClampedArray(await res.arrayBuffer());
  if (map.length !== SIZE * SIZE) throw new Error("photo background: unexpected answer");
  if (dropStrays(map) < SIZE * SIZE * 0.03) throw new NoSubjectError();

  const maskImg = sg.createImageData(SIZE, SIZE);
  for (let i = 0; i < map.length; i++) maskImg.data[i * 4 + 3] = map[i];
  sg.putImageData(maskImg, 0, 0);
  const big = canvasOf(w, h);
  const bg = big.getContext("2d", { willReadFrequently: true })!;
  bg.imageSmoothingQuality = "high";
  bg.drawImage(small, 0, 0, w, h);
  const alpha = cleanEdge(bg.getImageData(0, 0, w, h).data, w, h);

  const img = pg.getImageData(0, 0, w, h);
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < w * h; i++) {
    img.data[i * 4 + 3] = Math.min(img.data[i * 4 + 3], alpha[i]);
    if (alpha[i] > 128) {
      const x = i % w;
      const row = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (row < y0) y0 = row;
      if (row > y1) y1 = row;
    }
  }
  if (x1 < 0) throw new NoSubjectError();
  pg.putImageData(img, 0, 0);
  const subject = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
  subject.getContext("2d")!.drawImage(photo, x0, y0, subject.width, subject.height, 0, 0, subject.width, subject.height);
  const margin = Math.round(Math.max(w, h) * 0.008) + 3;
  return { subject, touchesEdge: x0 <= margin || y0 <= margin || x1 >= w - 1 - margin || y1 >= h - 1 - margin };
}

/** Draws the cut-out on one of the backgrounds, with a soft shadow. */
export function compose(cut: CutOut, key: BackgroundKey, target: HTMLCanvasElement = canvasOf(OUT_W, OUT_H)) {
  target.width = OUT_W;
  target.height = OUT_H;
  const g = target.getContext("2d")!;
  const [light, dark] = BACKGROUNDS[key];
  const grad = g.createRadialGradient(OUT_W * 0.4, OUT_H * 0.3, 0, OUT_W * 0.4, OUT_H * 0.3, OUT_W * 0.85);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.fillRect(0, 0, OUT_W, OUT_H);
  const { width, height } = cut.subject;
  const k = Math.min(FIT_W / width, FIT_H / height);
  g.save();
  g.shadowColor = "rgba(0,0,0,.5)";
  g.shadowBlur = 44;
  g.shadowOffsetX = 14;
  g.shadowOffsetY = 24;
  g.imageSmoothingQuality = "high";
  g.drawImage(cut.subject, (OUT_W - width * k) / 2, (OUT_H - height * k) / 2, width * k, height * k);
  g.restore();
  return target;
}
