import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody } from "../../middlewares/validate.middleware";
import { noticeController } from "./notice.controller";
import { noticeValidation } from "./notice.validation";

const noticeRouter = Router();

noticeRouter.use(requireAuth);
noticeRouter.get("/", noticeController.listNotices);
noticeRouter.post(
  "/",
  validateBody(noticeValidation.createNoticeSchema),
  noticeController.createNotice,
);

export default noticeRouter;
