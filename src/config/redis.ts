import { createClient } from "redis";
import { env } from "./env";

type RedisClient = ReturnType<typeof createClient>;

let redisClient: RedisClient | null = null;
let isRedisConnected = false;
let lastRedisError: string | null = null;

const getClient = () => {
  if (!env.REDIS_URL) {
    return null;
  }

  if (!redisClient) {
    redisClient = createClient({
      url: env.REDIS_URL,
    });

    redisClient.on("error", (error) => {
      isRedisConnected = false;
      lastRedisError = error instanceof Error ? error.message : "Unknown Redis error";
    });
  }

  return redisClient;
};

export const connectRedis = async (): Promise<void> => {
  const client = getClient();

  if (!client) {
    return;
  }

  try {
    if (!client.isOpen) {
      await client.connect();
    }

    await client.ping();
    isRedisConnected = true;
    lastRedisError = null;
  } catch (error) {
    isRedisConnected = false;
    lastRedisError = error instanceof Error ? error.message : "Unknown Redis error";

    if (env.REDIS_REQUIRED) {
      throw error;
    }
  }
};

export const disconnectRedis = async (): Promise<void> => {
  if (redisClient?.isOpen) {
    await redisClient.quit();
  }

  isRedisConnected = false;
};

export const getRedisClient = () => {
  if (!isRedisConnected) {
    return null;
  }

  return redisClient;
};

export const getRedisStatus = () => ({
  connected: isRedisConnected,
  configured: Boolean(env.REDIS_URL),
  required: env.REDIS_REQUIRED,
  error: lastRedisError,
});
