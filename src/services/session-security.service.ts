import { getRedisClient } from "../config/redis";

const sessionVersionKey = (userId: string) => `session:user:${userId}:version`;

const getSessionVersion = async (userId: string) => {
  const redis = getRedisClient();

  if (!redis) {
    return 0;
  }

  const value = await redis.get(sessionVersionKey(userId));
  return value ? Number(value) : 0;
};

const bumpSessionVersion = async (userId: string) => {
  const redis = getRedisClient();

  if (!redis) {
    return;
  }

  await redis.incr(sessionVersionKey(userId));
};

const isSessionVersionValid = async (userId: string, tokenVersion?: number) => {
  const currentVersion = await getSessionVersion(userId);

  if (currentVersion === 0 && tokenVersion === undefined) {
    return true;
  }

  return currentVersion === (tokenVersion ?? 0);
};

export const sessionSecurityService = {
  bumpSessionVersion,
  getSessionVersion,
  isSessionVersionValid,
};
