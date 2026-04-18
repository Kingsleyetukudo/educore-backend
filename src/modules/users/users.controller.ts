import { MembershipStatus, SchoolRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { usersService } from "./users.service";

const listUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await usersService.listUsers(req.authUser, {
      schoolId: typeof req.query.schoolId === "string" ? req.query.schoolId : undefined,
      role:
        typeof req.query.role === "string" && req.query.role in SchoolRole
          ? (req.query.role as SchoolRole)
          : undefined,
      status:
        typeof req.query.status === "string" && req.query.status in MembershipStatus
          ? (req.query.status as MembershipStatus)
          : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    });

    return sendSuccess(res, 200, "Users fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const createUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await usersService.createUser(req.authUser, req.body);

    return sendSuccess(res, 201, "User created successfully", result);
  } catch (error) {
    next(error);
  }
};

const updateMembershipStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await usersService.updateMembershipStatus(
      req.authUser,
      String(req.params.membershipId),
      req.body,
    );

    return sendSuccess(res, 200, "Membership status updated successfully", result);
  } catch (error) {
    next(error);
  }
};

const updateUserActive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await usersService.updateUserActive(
      req.authUser,
      String(req.params.userId),
      req.body,
    );

    return sendSuccess(res, 200, "User active status updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const usersController = {
  listUsers,
  createUser,
  updateMembershipStatus,
  updateUserActive,
};
