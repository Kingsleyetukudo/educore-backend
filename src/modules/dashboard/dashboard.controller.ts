import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { dashboardService } from "./dashboard.service";

const getPlatformOverview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await dashboardService.getPlatformOverview(req.authUser);

    return sendSuccess(res, 200, "Platform dashboard fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getSchoolOverview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await dashboardService.getSchoolOverview(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
    });

    return sendSuccess(res, 200, "School dashboard fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const dashboardController = {
  getPlatformOverview,
  getSchoolOverview,
};
