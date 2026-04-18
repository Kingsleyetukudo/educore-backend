import { UploadedFilePurpose } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { uploadsService } from "./uploads.service";

const uploadFile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await uploadsService.uploadFile(req.authUser, req.file, {
      schoolId: typeof req.body.schoolId === "string" ? req.body.schoolId : undefined,
      purpose:
        typeof req.body.purpose === "string" && req.body.purpose in UploadedFilePurpose
          ? (req.body.purpose as UploadedFilePurpose)
          : undefined,
    });

    return sendSuccess(res, 201, "File uploaded successfully", result);
  } catch (error) {
    next(error);
  }
};

const listFiles = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await uploadsService.listFiles(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      purpose:
        typeof req.query.purpose === "string" && req.query.purpose in UploadedFilePurpose
          ? (req.query.purpose as UploadedFilePurpose)
          : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    });

    return sendSuccess(res, 200, "Files fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const getFileById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await uploadsService.getFileById(req.authUser, String(req.params.fileId));

    return sendSuccess(res, 200, "File fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const uploadsController = {
  getFileById,
  listFiles,
  uploadFile,
};
