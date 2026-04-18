import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requirePlatformRole } from "../../middlewares/role.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { schoolsController } from "./schools.controller";
import { schoolsValidation } from "./schools.validation";

const schoolsRouter = Router();

schoolsRouter.use(requireAuth);
schoolsRouter.get("/", schoolsController.listSchools);
schoolsRouter.get("/me", schoolsController.getMySchool);
schoolsRouter.get(
  "/:schoolId",
  validateParams(commonParams.schoolId),
  schoolsController.getSchoolById,
);
schoolsRouter.patch(
  "/:schoolId/status",
  requirePlatformRole("SUPERADMIN"),
  validateParams(commonParams.schoolId),
  validateBody(schoolsValidation.updateSchoolStatusSchema),
  schoolsController.updateSchoolStatus,
);
schoolsRouter.post(
  "/",
  requirePlatformRole("SUPERADMIN"),
  validateBody(schoolsValidation.createSchoolSchema),
  schoolsController.createSchool,
);

export default schoolsRouter;
