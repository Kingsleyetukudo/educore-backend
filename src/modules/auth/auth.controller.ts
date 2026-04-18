import type { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import { authService } from "./auth.service";

const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.login(req.body);

    return sendSuccess(res, 200, "Login successful", result);
  } catch (error) {
    next(error);
  }
};

const me = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.authUser?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await authService.getCurrentUser(userId, req.authUser?.schoolId);

    return sendSuccess(res, 200, "Current user fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.refreshSession(req.body.refreshToken);

    return sendSuccess(res, 200, "Token refreshed successfully", result);
  } catch (error) {
    next(error);
  }
};

const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authService.logout(req.body.refreshToken);

    return sendSuccess(res, 200, "Logout successful", null);
  } catch (error) {
    next(error);
  }
};

const switchContext = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.authUser?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await authService.switchContext(userId, req.body.schoolId);

    return sendSuccess(res, 200, "Context switched successfully", result);
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.authUser?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    await authService.changePassword(userId, req.body);

    return sendSuccess(res, 200, "Password changed successfully", null);
  } catch (error) {
    next(error);
  }
};

const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.forgotPassword(req.body);

    return sendSuccess(
      res,
      200,
      "If the account exists, password reset instructions have been sent",
      result,
    );
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authService.resetPassword(req.body);

    return sendSuccess(res, 200, "Password reset successfully", null);
  } catch (error) {
    next(error);
  }
};

export const authController = {
  login,
  me,
  refresh,
  logout,
  switchContext,
  changePassword,
  forgotPassword,
  resetPassword,
};
