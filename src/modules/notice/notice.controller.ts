import { NoticeAudience } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { noticeService } from "./notice.service";

const listNotices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const audience =
      typeof req.query.audience === "string" && req.query.audience in NoticeAudience
        ? (req.query.audience as NoticeAudience)
        : undefined;

    const result = await noticeService.listNotices(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      audience,
    });

    return sendSuccess(res, 200, "Notices fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createNotice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await noticeService.createNotice(req.authUser, req.body);

    return sendSuccess(res, 201, "Notice created successfully", result);
  } catch (error) {
    next(error);
  }
};

export const noticeController = {
  listNotices,
  createNotice,
};
