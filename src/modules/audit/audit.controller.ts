import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { auditService } from "./audit.service";

const listAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await auditService.listAuditLogs(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      actorId: typeof req.query.actorId === "string" ? req.query.actorId : undefined,
      action: typeof req.query.action === "string" ? req.query.action : undefined,
      entity: typeof req.query.entity === "string" ? req.query.entity : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    });

    return sendSuccess(res, 200, "Audit logs fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const auditController = {
  listAuditLogs,
};
