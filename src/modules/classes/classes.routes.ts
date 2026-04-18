import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { classesController } from "./classes.controller";
import { classesValidation } from "./classes.validation";

const classesRouter = Router();

classesRouter.use(requireAuth);
classesRouter.get("/", classesController.listClasses);
classesRouter.get(
  "/:classId",
  validateParams(commonParams.classId),
  classesController.getClassById,
);
classesRouter.post(
  "/",
  validateBody(classesValidation.createClassSchema),
  classesController.createClass,
);
classesRouter.patch(
  "/:classId/teacher",
  validateParams(commonParams.classId),
  validateBody(classesValidation.assignClassTeacherSchema),
  classesController.assignTeacher,
);
classesRouter.post(
  "/:classId/students",
  validateParams(commonParams.classId),
  validateBody(classesValidation.manageClassStudentsSchema),
  classesController.addStudents,
);
classesRouter.delete(
  "/:classId/students",
  validateParams(commonParams.classId),
  validateBody(classesValidation.manageClassStudentsSchema),
  classesController.removeStudents,
);

export default classesRouter;
