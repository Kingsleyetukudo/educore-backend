import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateQuery } from "../../middlewares/validate.middleware";
import { auditController } from "./audit.controller";
import { auditValidation } from "./audit.validation";

const auditRouter = Router();

auditRouter.use(requireAuth);
auditRouter.get(
  "/",
  validateQuery(auditValidation.listAuditLogsQuerySchema),
  auditController.listAuditLogs,
);

export default auditRouter;
