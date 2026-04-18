declare module "cors" {
  import type { RequestHandler } from "express";

  interface CorsStatic {
    (options?: unknown): RequestHandler;
  }

  const cors: CorsStatic;

  export default cors;
}
