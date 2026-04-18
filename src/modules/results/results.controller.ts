import type { NextFunction, Request, Response } from "express";
import { AcademicTerm, AssessmentType } from "@prisma/client";
import { sendSuccess } from "../../utils/response";
import { resultsService } from "./results.service";

const listResults = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const term =
      typeof req.query.term === "string" && req.query.term in AcademicTerm
        ? (req.query.term as AcademicTerm)
        : undefined;
    const assessmentType =
      typeof req.query.assessmentType === "string" &&
      req.query.assessmentType in AssessmentType
        ? (req.query.assessmentType as AssessmentType)
        : undefined;

    const result = await resultsService.listResults(req.authUser, {
      classId: typeof req.query.classId === "string" ? req.query.classId : undefined,
      studentId: typeof req.query.studentId === "string" ? req.query.studentId : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      academicSession:
        typeof req.query.academicSession === "string"
          ? req.query.academicSession
          : undefined,
      term,
      assessmentType,
    });

    return sendSuccess(res, 200, "Results fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getResultsSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const term =
      typeof req.query.term === "string" && req.query.term in AcademicTerm
        ? (req.query.term as AcademicTerm)
        : undefined;
    const assessmentType =
      typeof req.query.assessmentType === "string" &&
      req.query.assessmentType in AssessmentType
        ? (req.query.assessmentType as AssessmentType)
        : undefined;

    const result = await resultsService.getSummary(req.authUser, {
      classId: typeof req.query.classId === "string" ? req.query.classId : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      academicSession:
        typeof req.query.academicSession === "string"
          ? req.query.academicSession
          : undefined,
      term,
      assessmentType,
    });

    return sendSuccess(res, 200, "Results summary fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const recordResults = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await resultsService.recordResults(req.authUser, req.body);

    return sendSuccess(res, 200, "Results saved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const resultsController = {
  listResults,
  getResultsSummary,
  recordResults,
};
