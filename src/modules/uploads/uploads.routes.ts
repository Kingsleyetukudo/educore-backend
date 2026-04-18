import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateParams, validateQuery } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { uploadsController } from "./uploads.controller";
import { uploadSingleFile } from "./uploads.middleware";
import { uploadsValidation } from "./uploads.validation";

const uploadsRouter = Router();

uploadsRouter.use(requireAuth);
uploadsRouter.get(
  "/",
  validateQuery(uploadsValidation.listUploadedFilesQuerySchema),
  uploadsController.listFiles,
);
uploadsRouter.get(
  "/:fileId",
  validateParams(commonParams.fileId),
  uploadsController.getFileById,
);
uploadsRouter.post("/", uploadSingleFile, uploadsController.uploadFile);

export default uploadsRouter;
