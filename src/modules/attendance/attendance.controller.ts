import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { attendanceService } from "./attendance.service";

const listAttendance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await attendanceService.listAttendance(req.authUser, {
      classId: typeof req.query.classId === "string" ? req.query.classId : undefined,
      studentId: typeof req.query.studentId === "string" ? req.query.studentId : undefined,
      date: typeof req.query.date === "string" ? req.query.date : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
    });

    return sendSuccess(res, 200, "Attendance fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getAttendanceSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await attendanceService.getSummary(req.authUser, {
      classId: typeof req.query.classId === "string" ? req.query.classId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
    });

    return sendSuccess(res, 200, "Attendance summary fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const markAttendance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await attendanceService.markAttendance(req.authUser, req.body);

    return sendSuccess(res, 200, "Attendance saved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const attendanceController = {
  listAttendance,
  getAttendanceSummary,
  markAttendance,
};
