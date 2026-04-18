import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { classesService } from "./classes.service";

const listClasses = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const schoolId =
      typeof req.query.schoolId === "string" ? req.query.schoolId : undefined;
    const result = await classesService.listClasses(req.authUser, schoolId);

    return sendSuccess(res, 200, "Classes fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getClassById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await classesService.getClassById(req.authUser, String(req.params.classId));

    return sendSuccess(res, 200, "Class fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createClass = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await classesService.createClass(req.authUser, req.body);

    return sendSuccess(res, 201, "Class created successfully", result);
  } catch (error) {
    next(error);
  }
};

const assignTeacher = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await classesService.assignTeacher(
      req.authUser,
      String(req.params.classId),
      req.body,
    );

    return sendSuccess(res, 200, "Class teacher updated successfully", result);
  } catch (error) {
    next(error);
  }
};

const addStudents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await classesService.addStudents(
      req.authUser,
      String(req.params.classId),
      req.body,
    );

    return sendSuccess(res, 200, "Students added to class successfully", result);
  } catch (error) {
    next(error);
  }
};

const removeStudents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await classesService.removeStudents(
      req.authUser,
      String(req.params.classId),
      req.body,
    );

    return sendSuccess(res, 200, "Students removed from class successfully", result);
  } catch (error) {
    next(error);
  }
};

export const classesController = {
  listClasses,
  getClassById,
  createClass,
  assignTeacher,
  addStudents,
  removeStudents,
};
