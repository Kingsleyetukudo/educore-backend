import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody } from "../../middlewares/validate.middleware";
import { calendarController } from "./calendar.controller";
import { calendarValidation } from "./calendar.validation";

const calendarRouter = Router();

calendarRouter.use(requireAuth);
calendarRouter.get("/", calendarController.listEvents);
calendarRouter.post(
  "/",
  validateBody(calendarValidation.createCalendarEventSchema),
  calendarController.createEvent,
);

export default calendarRouter;
