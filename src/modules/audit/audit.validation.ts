import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";

export const listAuditLogsQuerySchema = z.object({
  schoolId: z.string().cuid().optional(),
  actorId: z.string().cuid().optional(),
  action: z.string().min(1).optional(),
  entity: z.string().min(1).optional(),
  ...paginationQuerySchema,
});

export const auditValidation = {
  listAuditLogsQuerySchema,
};
