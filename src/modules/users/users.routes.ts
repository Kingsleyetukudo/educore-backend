import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams, validateQuery } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { usersController } from "./users.controller";
import { usersValidation } from "./users.validation";

const usersRouter = Router();

usersRouter.use(requireAuth);
usersRouter.get(
  "/",
  validateQuery(usersValidation.listUsersQuerySchema),
  usersController.listUsers,
);
usersRouter.post("/", validateBody(usersValidation.createSchoolUserSchema), usersController.createUser);
usersRouter.patch(
  "/memberships/:membershipId/status",
  validateParams(commonParams.membershipId),
  validateBody(usersValidation.updateMembershipStatusSchema),
  usersController.updateMembershipStatus,
);
usersRouter.patch(
  "/:userId/active",
  validateParams(commonParams.userId),
  validateBody(usersValidation.updateUserActiveSchema),
  usersController.updateUserActive,
);

export default usersRouter;
