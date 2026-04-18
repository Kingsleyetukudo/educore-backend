import { PaymentStatus } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { paymentsService } from "./payments.service";

const listPayments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const status =
      typeof req.query.status === "string" && req.query.status in PaymentStatus
        ? (req.query.status as PaymentStatus)
        : undefined;

    const result = await paymentsService.listPayments(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      studentId: typeof req.query.studentId === "string" ? req.query.studentId : undefined,
      status,
    });

    return sendSuccess(res, 200, "Payments fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createPayment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await paymentsService.createPayment(req.authUser, req.body);

    return sendSuccess(res, 201, "Payment created successfully", result);
  } catch (error) {
    next(error);
  }
};

const updatePaymentStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await paymentsService.updatePaymentStatus(
      req.authUser,
      String(req.params.paymentId),
      req.body,
    );

    return sendSuccess(res, 200, "Payment status updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const paymentsController = {
  listPayments,
  createPayment,
  updatePaymentStatus,
};
