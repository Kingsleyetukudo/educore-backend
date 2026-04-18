import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { libraryService } from "./library.service";

const listBooks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await libraryService.listBooks(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
    });

    return sendSuccess(res, 200, "Library books fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await libraryService.createBook(req.authUser, req.body);

    return sendSuccess(res, 201, "Library book created successfully", result);
  } catch (error) {
    next(error);
  }
};

const updateBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await libraryService.updateBook(req.authUser, String(req.params.bookId), req.body);

    return sendSuccess(res, 200, "Library book updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const libraryController = {
  listBooks,
  createBook,
  updateBook,
};
