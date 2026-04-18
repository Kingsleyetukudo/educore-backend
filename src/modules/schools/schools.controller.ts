import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { schoolsService } from "./schools.service";

const listSchools = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await schoolsService.listSchools(req.authUser);

    return sendSuccess(res, 200, "Schools fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getSchoolById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await schoolsService.getSchoolById(req.authUser, String(req.params.schoolId));

    return sendSuccess(res, 200, "School fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getMySchool = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await schoolsService.getMySchool(req.authUser);

    return sendSuccess(res, 200, "Current school fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createSchool = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await schoolsService.createSchool(req.authUser, req.body);

    return sendSuccess(res, 201, "School created successfully", result);
  } catch (error) {
    next(error);
  }
};

const updateSchoolStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await schoolsService.updateSchoolStatus(
      req.authUser,
      String(req.params.schoolId),
      req.body,
    );

    return sendSuccess(res, 200, "School status updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const schoolsController = {
  listSchools,
  getSchoolById,
  getMySchool,
  createSchool,
  updateSchoolStatus,
};
