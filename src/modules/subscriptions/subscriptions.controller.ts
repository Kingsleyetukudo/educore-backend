import { SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { subscriptionsService } from "./subscriptions.service";

const listSubscriptions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await subscriptionsService.listSubscriptions(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      plan:
        typeof req.query.plan === "string" && req.query.plan in SubscriptionPlan
          ? (req.query.plan as SubscriptionPlan)
          : undefined,
      status:
        typeof req.query.status === "string" && req.query.status in SubscriptionStatus
          ? (req.query.status as SubscriptionStatus)
          : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    });

    return sendSuccess(res, 200, "Subscriptions fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createSubscription = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await subscriptionsService.createSubscription(req.authUser, req.body);

    return sendSuccess(res, 201, "Subscription created successfully", result);
  } catch (error) {
    next(error);
  }
};

const updateSubscription = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await subscriptionsService.updateSubscription(
      req.authUser,
      String(req.params.subscriptionId),
      req.body,
    );

    return sendSuccess(res, 200, "Subscription updated successfully", result);
  } catch (error) {
    next(error);
  }
};

const createSubscriptionPayment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const result = await subscriptionsService.createSubscriptionPayment(
      req.authUser,
      String(req.params.subscriptionId),
      req.body,
    );

    return sendSuccess(res, 201, "Subscription payment created successfully", result);
  } catch (error) {
    next(error);
  }
};

export const subscriptionsController = {
  createSubscription,
  createSubscriptionPayment,
  listSubscriptions,
  updateSubscription,
};
