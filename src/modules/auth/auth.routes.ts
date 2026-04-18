import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { authRateLimiter } from "../../middlewares/rate-limit.middleware";
import { validateBody } from "../../middlewares/validate.middleware";
import { authController } from "./auth.controller";
import { authValidation } from "./auth.validation";

const authRouter = Router();

authRouter.post(
  "/login",
  authRateLimiter,
  validateBody(authValidation.loginSchema),
  authController.login,
);
authRouter.post(
  "/forgot-password",
  authRateLimiter,
  validateBody(authValidation.forgotPasswordSchema),
  authController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  authRateLimiter,
  validateBody(authValidation.resetPasswordSchema),
  authController.resetPassword,
);
authRouter.post(
  "/refresh",
  authRateLimiter,
  validateBody(authValidation.refreshTokenSchema),
  authController.refresh,
);
authRouter.post(
  "/logout",
  validateBody(authValidation.refreshTokenSchema),
  authController.logout,
);
authRouter.get("/me", requireAuth, authController.me);
authRouter.post(
  "/switch-context",
  requireAuth,
  validateBody(authValidation.switchContextSchema),
  authController.switchContext,
);
authRouter.post(
  "/change-password",
  requireAuth,
  validateBody(authValidation.changePasswordSchema),
  authController.changePassword,
);

export default authRouter;
