import type { PlatformRole, SchoolRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

export const requirePlatformRole = (...roles: PlatformRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.platformRole)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }

    next();
  };
};

export const requireSchoolRole = (...roles: SchoolRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser?.schoolRole || !roles.includes(req.authUser.schoolRole)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }

    next();
  };
};
