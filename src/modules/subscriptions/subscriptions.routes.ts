import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams, validateQuery } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { subscriptionsController } from "./subscriptions.controller";
import { subscriptionsValidation } from "./subscriptions.validation";

const subscriptionsRouter = Router();

subscriptionsRouter.use(requireAuth);
subscriptionsRouter.get(
  "/",
  validateQuery(subscriptionsValidation.listSubscriptionsQuerySchema),
  subscriptionsController.listSubscriptions,
);
subscriptionsRouter.post(
  "/",
  validateBody(subscriptionsValidation.createSubscriptionSchema),
  subscriptionsController.createSubscription,
);
subscriptionsRouter.patch(
  "/:subscriptionId",
  validateParams(commonParams.subscriptionId),
  validateBody(subscriptionsValidation.updateSubscriptionSchema),
  subscriptionsController.updateSubscription,
);
subscriptionsRouter.post(
  "/:subscriptionId/payments",
  validateParams(commonParams.subscriptionId),
  validateBody(subscriptionsValidation.createSubscriptionPaymentSchema),
  subscriptionsController.createSubscriptionPayment,
);

export default subscriptionsRouter;
