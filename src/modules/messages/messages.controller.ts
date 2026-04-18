import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { messagesService } from "./messages.service";

const listMessages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const box =
      req.query.box === "sent" || req.query.box === "all" || req.query.box === "inbox"
        ? req.query.box
        : undefined;

    const result = await messagesService.listMessages(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      box,
    });

    return sendSuccess(res, 200, "Messages fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const sendMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await messagesService.sendMessage(req.authUser, req.body);

    return sendSuccess(res, 201, "Message sent successfully", result);
  } catch (error) {
    next(error);
  }
};

const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await messagesService.markAsRead(req.authUser, String(req.params.messageId));

    return sendSuccess(res, 200, "Message marked as read successfully", result);
  } catch (error) {
    next(error);
  }
};

export const messagesController = {
  listMessages,
  sendMessage,
  markAsRead,
};
