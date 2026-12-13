import Redis from "ioredis";

type RedisShared = {
  __nakloRedis?: Redis;
};

const shared = globalThis as RedisShared;

export function redisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (!shared.__nakloRedis) {
    shared.__nakloRedis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      connectTimeout: 2000,
      retryStrategy(times) {
        if (times > 3) return null;
        return Math.min(times * 250, 1000);
      },
    });
  }
  return shared.__nakloRedis;
}

export async function redisPing(): Promise<boolean> {
  const redis = redisClient();
  if (!redis) return false;
  try {
    if (redis.status === "wait") await redis.connect();
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}
