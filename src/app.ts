import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "node:path";
import { corsOptions } from "./config/cors";
import { env } from "./config/env";
import { getDatabaseStatus } from "./config/db";
import { getRedisStatus } from "./config/redis";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware";
import apiRouter from "./routes";

const app = express();

app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(morgan("dev"));
app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: env.REQUEST_BODY_LIMIT }));
app.use(`/${env.UPLOAD_DIR}`, express.static(path.resolve(process.cwd(), env.UPLOAD_DIR)));

app.get("/", (req, res) => {
  res.status(200).json({
    message: "API is running",
    environment: env.NODE_ENV,
  });
});

app.get("/health", (req, res) => {
  const database = getDatabaseStatus();
  const redis = getRedisStatus();

  res.status(database.connected ? 200 : 503).json({
    message: database.connected ? "Service is healthy" : "Service is running with database unavailable",
    environment: env.NODE_ENV,
    database,
    redis,
  });
});

app.use("/api", apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
