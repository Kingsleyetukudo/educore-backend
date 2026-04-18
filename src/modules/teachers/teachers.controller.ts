import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { teachersService } from "./teachers.service";

const listTeachers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const schoolId =
      typeof req.query.schoolId === "string" ? req.query.schoolId : undefined;
    const result = await teachersService.listTeachers(req.authUser, schoolId);

    return sendSuccess(res, 200, "Teachers fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getTeacherById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await teachersService.getTeacherById(req.authUser, String(req.params.teacherId));

    return sendSuccess(res, 200, "Teacher fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const teachersController = {
  listTeachers,
  getTeacherById,
};
