import type { NextFunction, Request, Response } from "express";
import { sessionSecurityService } from "../services/session-security.service";
import { verifyAccessToken } from "../utils/jwt";

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  try {
    const token = authHeader.replace("Bearer ", "").trim();
    const payload = verifyAccessToken(token);
    const isSessionValid = await sessionSecurityService.isSessionVersionValid(
      payload.sub,
      payload.sessionVersion,
    );

    if (!isSessionValid) {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
      });
    }

    req.authUser = {
      userId: payload.sub,
      email: payload.email,
      platformRole: payload.platformRole,
      schoolId: payload.schoolId,
      schoolRole: payload.schoolRole,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
