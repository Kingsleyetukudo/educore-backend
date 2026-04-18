import { z } from "zod";

export const schoolDashboardQuerySchema = z.object({
  schoolId: z.string().cuid().optional(),
});

export const dashboardValidation = {
  schoolDashboardQuerySchema,
};
