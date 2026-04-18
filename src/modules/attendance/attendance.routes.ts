import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateQuery } from "../../middlewares/validate.middleware";
import { attendanceController } from "./attendance.controller";
import { attendanceValidation } from "./attendance.validation";

const attendanceRouter = Router();

attendanceRouter.use(requireAuth);
attendanceRouter.get(
  "/",
  validateQuery(attendanceValidation.listAttendanceQuerySchema),
  attendanceController.listAttendance,
);
attendanceRouter.get(
  "/summary",
  validateQuery(attendanceValidation.attendanceSummaryQuerySchema),
  attendanceController.getAttendanceSummary,
);
attendanceRouter.post(
  "/mark",
  validateBody(attendanceValidation.markAttendanceSchema),
  attendanceController.markAttendance,
);

export default attendanceRouter;
