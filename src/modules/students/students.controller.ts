import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { studentsService } from "./students.service";

const listStudents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const schoolId =
      typeof req.query.schoolId === "string" ? req.query.schoolId : undefined;
    const result = await studentsService.listStudents(req.authUser, schoolId);

    return sendSuccess(res, 200, "Students fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getStudentById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await studentsService.getStudentById(req.authUser, String(req.params.studentId));

    return sendSuccess(res, 200, "Student fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const assignClass = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await studentsService.assignClass(
      req.authUser,
      String(req.params.studentId),
      req.body,
    );

    return sendSuccess(res, 200, "Student class updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const studentsController = {
  listStudents,
  getStudentById,
  assignClass,
};
