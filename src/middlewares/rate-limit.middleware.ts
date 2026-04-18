import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { getRedisClient } from "../config/redis";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, RateLimitEntry>();

const getClientKey = (req: Request) => {
  const forwardedFor = req.headers["x-forwarded-for"];
  const ip =
    typeof forwardedFor === "string" ? forwardedFor.split(",")[0]?.trim() : req.ip;

  return `${ip ?? "unknown"}:${req.path}`;
};

const applyMemoryLimit = (req: Request, res: Response, next: NextFunction) => {
  const now = Date.now();
  const key = getClientKey(req);
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, {
      count: 1,
      resetAt: now + env.AUTH_RATE_LIMIT_WINDOW_MS,
    });
    next();
    return;
  }

  existing.count += 1;

  if (existing.count > env.AUTH_RATE_LIMIT_MAX) {
    const retryAfterSeconds = Math.ceil((existing.resetAt - now) / 1000);

    return res
      .status(429)
      .setHeader("Retry-After", String(retryAfterSeconds))
      .json({
        success: false,
        message: "Too many authentication attempts. Please try again later.",
      });
  }

  next();
};

export const authRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  const redis = getRedisClient();

  if (!redis) {
    applyMemoryLimit(req, res, next);
    return;
  }

  try {
    const key = `rate-limit:auth:${getClientKey(req)}`;
    const count = await redis.incr(key);

    if (count === 1) {
      await redis.pExpire(key, env.AUTH_RATE_LIMIT_WINDOW_MS);
    }

    if (count > env.AUTH_RATE_LIMIT_MAX) {
      const ttl = await redis.pTTL(key);
      const retryAfterSeconds = ttl > 0 ? Math.ceil(ttl / 1000) : 60;

      return res
        .status(429)
        .setHeader("Retry-After", String(retryAfterSeconds))
        .json({
          success: false,
          message: "Too many authentication attempts. Please try again later.",
        });
    }

    next();
  } catch {
    applyMemoryLimit(req, res, next);
  }
};
