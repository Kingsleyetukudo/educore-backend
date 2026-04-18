import { env } from "./env";

type CorsCallback = (error: Error | null, allow?: boolean) => void;
type CorsOptions = {
  credentials: boolean;
  origin: (origin: string | undefined, callback: CorsCallback) => void;
};

const parseOrigins = () =>
  env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

export const corsOptions: CorsOptions = {
  credentials: true,
  origin(origin, callback) {
    const allowedOrigins = parseOrigins();

    if (allowedOrigins.includes("*")) {
      callback(null, true);
      return;
    }

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Not allowed by CORS"));
  },
};
