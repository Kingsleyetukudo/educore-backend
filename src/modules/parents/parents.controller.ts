import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { parentsService } from "./parents.service";

const listParents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await parentsService.listParents(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      studentId: typeof req.query.studentId === "string" ? req.query.studentId : undefined,
    });

    return sendSuccess(res, 200, "Parents fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createParentLink = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await parentsService.createParentLink(req.authUser, req.body);

    return sendSuccess(res, 201, "Parent linked successfully", result);
  } catch (error) {
    next(error);
  }
};

export const parentsController = {
  listParents,
  createParentLink,
};
