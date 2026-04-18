import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requirePlatformRole } from "../../middlewares/role.middleware";
import { validateQuery } from "../../middlewares/validate.middleware";
import { dashboardController } from "./dashboard.controller";
import { dashboardValidation } from "./dashboard.validation";

const dashboardRouter = Router();

dashboardRouter.use(requireAuth);
dashboardRouter.get(
  "/platform",
  requirePlatformRole("SUPERADMIN"),
  dashboardController.getPlatformOverview,
);
dashboardRouter.get(
  "/school",
  validateQuery(dashboardValidation.schoolDashboardQuerySchema),
  dashboardController.getSchoolOverview,
);

export default dashboardRouter;
