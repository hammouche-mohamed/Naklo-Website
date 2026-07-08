let audioCtx: AudioContext | null = null;
const DEFAULT_ALERT_VOLUME = 0.35;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtxConstructor = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtxConstructor) return null;
  if (audioCtx?.state === "closed") {
    audioCtx = null;
  }
  if (!audioCtx) audioCtx = new AudioCtxConstructor();
  return audioCtx;
}

function playTone(ctx: AudioContext, freq: number, start: number, duration: number, volume = DEFAULT_ALERT_VOLUME) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.03);
  gain.gain.setValueAtTime(volume * 0.85, start + duration * 0.65);
  gain.gain.linearRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration);
}

export type AlertSound = "new_order" | "cancel" | "ready" | "ping";

export function unlockAudio(): Promise<void> {
  const ctx = getCtx();
  if (!ctx) return Promise.resolve();
  if (ctx.state === "suspended") {
    return ctx.resume().then(() => {}).catch(() => {});
  }
  return Promise.resolve();
}

export async function playAlert(type: AlertSound, volume: number = DEFAULT_ALERT_VOLUME) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // ignore resume failures
    }
  }

  if (ctx.state !== "running") {
    return;
  }

  const clampedVolume = Math.max(0, Math.min(1, volume));
  const effectiveVolume = clampedVolume > 0 ? clampedVolume * clampedVolume : 0;
  const now = ctx.currentTime;
  const patterns: Record<AlertSound, { freq: number; duration: number }[]> = {
    ping: [
      { freq: 880, duration: 0.15 },
      { freq: 1100, duration: 0.15 },
      { freq: 1319, duration: 0.20 },
    ],
    new_order: [
      { freq: 880, duration: 0.22 },
      { freq: 1100, duration: 0.22 },
      { freq: 1320, duration: 0.30 },
    ],
    cancel: [
      { freq: 440, duration: 0.24 },
      { freq: 330, duration: 0.20 },
      { freq: 220, duration: 0.20 },
      { freq: 110, duration: 0.18 },
    ],
    ready: [
      { freq: 660, duration: 0.18 },
      { freq: 880, duration: 0.18 },
      { freq: 1100, duration: 0.18 },
      { freq: 1320, duration: 0.22 },
      { freq: 880, duration: 0.18 },
    ],
  };

  let offset = 0;
  patterns[type].forEach(({ freq, duration }) => {
    playTone(ctx, freq, now + offset, duration, effectiveVolume);
    offset += duration + 0.06;
  });
}
