import "dotenv/config";
import { z } from "zod";

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return value;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1).optional(),
  SHADOW_DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(12, "JWT_SECRET must be at least 12 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z.string().default("*"),
  REQUEST_BODY_LIMIT: z.string().default("1mb"),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().positive().default(30),
  PASSWORD_RESET_RETURN_TOKEN: booleanFromEnv.default(false),
  FRONTEND_URL: z.string().url().optional(),
  REDIS_URL: z.string().min(1).optional(),
  REDIS_REQUIRED: booleanFromEnv.default(false),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: booleanFromEnv.default(false),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  EMAIL_FROM: z.string().default("Educore <no-reply@educore.local>"),
  UPLOAD_DIR: z.string().default("uploads"),
  UPLOAD_MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  SEED_SUPERADMIN_EMAIL: z.string().email().default("superadmin@educore.local"),
  SEED_SUPERADMIN_PASSWORD: z.string().min(8).default("SuperAdmin123!"),
  SEED_SUPERADMIN_FIRST_NAME: z.string().min(1).default("Platform"),
  SEED_SUPERADMIN_LAST_NAME: z.string().min(1).default("Owner"),
  SEED_SCHOOL_NAME: z.string().min(1).default("Educore Demo School"),
  SEED_SCHOOL_SLUG: z.string().min(1).default("educore-demo-school"),
  SEED_SCHOOL_EMAIL: z.string().email().default("admin@educore.local"),
  SEED_SCHOOL_ADMIN_FIRST_NAME: z.string().min(1).default("School"),
  SEED_SCHOOL_ADMIN_LAST_NAME: z.string().min(1).default("Admin"),
  SEED_SCHOOL_ADMIN_PASSWORD: z.string().min(8).default("SchoolAdmin123!"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:", parsedEnv.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsedEnv.data;
