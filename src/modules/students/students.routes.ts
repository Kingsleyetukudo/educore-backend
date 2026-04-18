import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { studentsController } from "./students.controller";
import { studentsValidation } from "./students.validation";

const studentsRouter = Router();

studentsRouter.use(requireAuth);
studentsRouter.get("/", studentsController.listStudents);
studentsRouter.get(
  "/:studentId",
  validateParams(commonParams.studentId),
  studentsController.getStudentById,
);
studentsRouter.patch(
  "/:studentId/class",
  validateParams(commonParams.studentId),
  validateBody(studentsValidation.assignStudentClassSchema),
  studentsController.assignClass,
);

export default studentsRouter;
