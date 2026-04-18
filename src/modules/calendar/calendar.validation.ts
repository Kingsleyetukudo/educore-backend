import { z } from "zod";

export const createCalendarEventSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  schoolId: z.string().cuid().optional(),
});

export const calendarValidation = {
  createCalendarEventSchema,
};
