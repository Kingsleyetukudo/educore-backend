import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateQuery } from "../../middlewares/validate.middleware";
import { resultsController } from "./results.controller";
import { resultsValidation } from "./results.validation";

const resultsRouter = Router();

resultsRouter.use(requireAuth);
resultsRouter.get(
  "/",
  validateQuery(resultsValidation.listResultsQuerySchema),
  resultsController.listResults,
);
resultsRouter.get(
  "/summary",
  validateQuery(resultsValidation.resultsSummaryQuerySchema),
  resultsController.getResultsSummary,
);
resultsRouter.post(
  "/record",
  validateBody(resultsValidation.recordResultsSchema),
  resultsController.recordResults,
);

export default resultsRouter;
