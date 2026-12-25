import IORedis from "ioredis";

import { env } from "../config/env";

let redis: IORedis | null = null;

export function getRedisConnection(): IORedis | null {
  if (!env.REDIS_URL) {
    return null;
  }

  if (!redis) {
    redis = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null
    });
  }

  return redis;
}
