import { Worker } from "node:worker_threads";
import path from "node:path";

/**
 * Finds the dish in a photo, on the server: U²-Net small (models/u2netp.onnx, Apache-2.0) run by onnxruntime-web (MIT).
 * Everything stays in memory: no photo and no result is ever written to the disk or the database.
 *
 * It runs in its own thread, one photo at a time, so orders and screens are never frozen while it computes.
 * The thread is closed after a few quiet minutes to give its memory (a few hundred MB) back.
 */
export const MODEL_SIZE = 320;
export const PIXEL_BYTES = 3 * MODEL_SIZE * MODEL_SIZE; // RGB, one byte each
const MAX_WAITING = 6;
const TIMEOUT_MS = 40_000;
const IDLE_MS = 5 * 60_000;

// The thread's own code. It is given as text so it does not depend on how the app is bundled.
const WORKER = `
const { parentPort, workerData } = require("node:worker_threads");
const { createRequire } = require("node:module");
const fs = require("node:fs");
const ort = createRequire(workerData.from)("onnxruntime-web");
ort.env.wasm.numThreads = 1;
let session = null;
parentPort.on("message", async ({ id, rgb }) => {
  try {
    session ||= await ort.InferenceSession.create(fs.readFileSync(workerData.model));
    const S = ${MODEL_SIZE}, mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    const x = new Float32Array(3 * S * S);
    for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) x[k * S * S + i] = (rgb[i * 3 + k] / 255 - mean[k]) / std[k];
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, S, S]) });
    const y = out[session.outputNames[0]].data;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < S * S; i++) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; }
    // the map is stretched to 0..255, so a photo where the model saw nothing must be told apart first
    if (hi < 0.5) return parentPort.postMessage({ id, mask: null });
    const mask = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) mask[i] = (255 * (y[i] - lo)) / (hi - lo || 1);
    parentPort.postMessage({ id, mask }, [mask.buffer]);
  } catch (e) {
    parentPort.postMessage({ id, error: String((e && e.message) || e) });
  }
});
`;

export class BusyError extends Error {}

type State = { worker: Worker | null; queue: Promise<unknown>; waiting: number; idle: ReturnType<typeof setTimeout> | null; nextId: number };
const state = ((globalThis as unknown as { __nakloSubject?: State }).__nakloSubject ??= { worker: null, queue: Promise.resolve(), waiting: 0, idle: null, nextId: 0 });

function stop() {
  if (state.idle) clearTimeout(state.idle);
  state.idle = null;
  state.worker?.terminate().catch(() => {});
  state.worker = null;
}

function ask(rgb: Uint8Array): Promise<Uint8Array | null> {
  if (state.idle) clearTimeout(state.idle);
  if (!state.worker) {
    const root = process.cwd();
    state.worker = new Worker(WORKER, { eval: true, workerData: { from: path.join(root, "package.json"), model: path.join(root, "models", "u2netp.onnx") } });
    state.worker.unref();
  }
  const worker = state.worker;
  const id = ++state.nextId;
  return new Promise((resolve, reject) => {
    const done = (error: Error | null, mask: Uint8Array | null = null) => {
      clearTimeout(timer);
      worker.off("message", onMessage);
      worker.off("error", onError);
      worker.off("exit", onExit);
      if (error) {
        stop();
        reject(error);
      } else {
        state.idle = setTimeout(stop, IDLE_MS);
        state.idle.unref();
        resolve(mask);
      }
    };
    const onMessage = (m: { id: number; mask?: Uint8Array | null; error?: string }) => {
      if (m.id === id) done(m.error ? new Error(m.error) : null, m.mask ?? null);
    };
    const onError = (e: Error) => done(e);
    const onExit = () => done(new Error("the photo thread stopped"));
    const timer = setTimeout(() => done(new Error("the photo thread took too long")), TIMEOUT_MS);
    worker.on("message", onMessage);
    worker.on("error", onError);
    worker.on("exit", onExit);
    worker.postMessage({ id, rgb });
  });
}

/** 320x320 RGB pixels in; a 320x320 "this is the dish" map out (null: nothing found). */
export function findSubject(rgb: Uint8Array): Promise<Uint8Array | null> {
  if (state.waiting >= MAX_WAITING) return Promise.reject(new BusyError());
  state.waiting++;
  const job = state.queue.then(() => ask(rgb));
  state.queue = job.catch(() => {});
  return job.finally(() => state.waiting--);
}
