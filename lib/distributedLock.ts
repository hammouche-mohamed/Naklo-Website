import { redisClient } from "@/lib/redis";

const local = new Map<string, number>();

export async function acquireLock(key: string, ttlMs: number): Promise<{ acquired: boolean; release: () => Promise<void> }> {
  const redisKey = `naklo:lock:${key}`;
  const redis = redisClient();
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      const token = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      const acquired = await redis.set(redisKey, token, "PX", ttlMs, "NX");
      return {
        acquired: acquired === "OK",
        release: async () => {
          await redis.eval(
            "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
            1,
            redisKey,
            token
          ).catch(() => 0);
        },
      };
    } catch {
      // A Redis outage must not allow duplicate local jobs in a one-process fallback.
    }
  }

  const until = local.get(key) ?? 0;
  const now = Date.now();
  if (until > now) return { acquired: false, release: async () => {} };
  local.set(key, now + ttlMs);
  return {
    acquired: true,
    release: async () => {
      if ((local.get(key) ?? 0) === now + ttlMs) local.delete(key);
    },
  };
}
