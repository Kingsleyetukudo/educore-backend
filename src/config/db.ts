import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

declare global {
  var __prisma__: PrismaClient | undefined;
}

const globalForPrisma = globalThis as typeof globalThis & {
  __prisma__?: PrismaClient;
};

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

export const prisma =
  globalForPrisma.__prisma__ ??
  new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  globalForPrisma.__prisma__ = prisma;
}

let isDatabaseConnected = false;
let lastDatabaseError: string | null = null;

export const connectDB = async (): Promise<void> => {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    isDatabaseConnected = true;
    lastDatabaseError = null;
  } catch (error) {
    isDatabaseConnected = false;
    lastDatabaseError = error instanceof Error ? error.message : "Unknown database error";
    throw error;
  }
};

export const disconnectDB = async (): Promise<void> => {
  await prisma.$disconnect();
  isDatabaseConnected = false;
};

export const getDatabaseStatus = () => ({
  connected: isDatabaseConnected,
  error: lastDatabaseError,
});
