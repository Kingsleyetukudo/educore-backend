import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { commonParams } from "../../validations/common";
import { libraryController } from "./library.controller";
import { libraryValidation } from "./library.validation";

const libraryRouter = Router();

libraryRouter.use(requireAuth);
libraryRouter.get("/", libraryController.listBooks);
libraryRouter.post(
  "/",
  validateBody(libraryValidation.createLibraryBookSchema),
  libraryController.createBook,
);
libraryRouter.patch(
  "/:bookId",
  validateParams(commonParams.bookId),
  validateBody(libraryValidation.updateLibraryBookSchema),
  libraryController.updateBook,
);

export default libraryRouter;
