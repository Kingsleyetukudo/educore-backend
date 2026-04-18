import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const migrationUrl = process.env.DIRECT_URL ?? env("DATABASE_URL");
const shadowDatabaseUrl = process.env.SHADOW_DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationUrl,
    ...(shadowDatabaseUrl ? { shadowDatabaseUrl } : {}),
  },
});
