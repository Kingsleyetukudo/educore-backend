import type { PlatformRole, SchoolRole } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        userId: string;
        email: string;
        platformRole: PlatformRole;
        schoolId: string | null;
        schoolRole: SchoolRole | null;
      };
    }
  }
}

export {};
