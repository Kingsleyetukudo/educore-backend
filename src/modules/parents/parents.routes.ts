import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validateBody } from "../../middlewares/validate.middleware";
import { parentsController } from "./parents.controller";
import { parentsValidation } from "./parents.validation";

const parentsRouter = Router();

parentsRouter.use(requireAuth);
parentsRouter.get("/", parentsController.listParents);
parentsRouter.post(
  "/",
  validateBody(parentsValidation.createParentLinkSchema),
  parentsController.createParentLink,
);

export default parentsRouter;
