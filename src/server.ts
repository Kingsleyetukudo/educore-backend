import app from "./app";
import { connectDB, disconnectDB } from "./config/db";
import { env } from "./config/env";
import { connectRedis, disconnectRedis } from "./config/redis";

const DB_RETRY_INTERVAL_MS = 30000;

const startServer = async () => {
  const server = app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });

  let retryTimer: NodeJS.Timeout | null = null;
  let isConnecting = false;
  let isShuttingDown = false;

  const clearRetryTimer = () => {
    if (!retryTimer) {
      return;
    }

    clearTimeout(retryTimer);
    retryTimer = null;
  };

  const scheduleRetry = () => {
    if (retryTimer || isShuttingDown) {
      return;
    }

    retryTimer = setTimeout(() => {
      retryTimer = null;
      void ensureDatabaseConnection();
    }, DB_RETRY_INTERVAL_MS);
  };

  const ensureDatabaseConnection = async () => {
    if (isConnecting || isShuttingDown) {
      return;
    }

    isConnecting = true;

    try {
      await connectDB();
      console.log("Database connected successfully");
      clearRetryTimer();
    } catch (error) {
      console.error("Database connection failed:", error);
      scheduleRetry();
    } finally {
      isConnecting = false;
    }
  };

  await ensureDatabaseConnection();
  await connectRedis();

  const shutdown = async () => {
    isShuttingDown = true;
    clearRetryTimer();
    await disconnectRedis();
    await disconnectDB();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
