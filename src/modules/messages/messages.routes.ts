import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { messagesController } from "./messages.controller";
import { messagesValidation } from "./messages.validation";

const messagesRouter = Router();

messagesRouter.use(requireAuth);
messagesRouter.get("/", messagesController.listMessages);
messagesRouter.post(
  "/",
  validateBody(messagesValidation.sendMessageSchema),
  messagesController.sendMessage,
);
messagesRouter.patch(
  "/:messageId/read",
  validateParams(commonParams.messageId),
  messagesController.markAsRead,
);

export default messagesRouter;
