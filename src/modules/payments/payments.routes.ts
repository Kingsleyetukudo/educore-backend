import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { paymentsController } from "./payments.controller";
import { paymentsValidation } from "./payments.validation";

const paymentsRouter = Router();

paymentsRouter.use(requireAuth);
paymentsRouter.get("/", paymentsController.listPayments);
paymentsRouter.post(
  "/",
  validateBody(paymentsValidation.createPaymentSchema),
  paymentsController.createPayment,
);
paymentsRouter.patch(
  "/:paymentId/status",
  validateParams(commonParams.paymentId),
  validateBody(paymentsValidation.updatePaymentStatusSchema),
  paymentsController.updatePaymentStatus,
);

export default paymentsRouter;
