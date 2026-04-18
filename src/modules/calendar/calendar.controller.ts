import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { calendarService } from "./calendar.service";

const listEvents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await calendarService.listEvents(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
    });

    return sendSuccess(res, 200, "Calendar events fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await calendarService.createEvent(req.authUser, req.body);

    return sendSuccess(res, 201, "Calendar event created successfully", result);
  } catch (error) {
    next(error);
  }
};

export const calendarController = {
  listEvents,
  createEvent,
};
