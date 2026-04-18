import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { teachersController } from "./teachers.controller";

const teachersRouter = Router();

teachersRouter.use(requireAuth);
teachersRouter.get("/", teachersController.listTeachers);
teachersRouter.get(
  "/:teacherId",
  validateParams(commonParams.teacherId),
  teachersController.getTeacherById,
);

export default teachersRouter;
