import { z } from "zod";

export const createParentLinkSchema = z.object({
  studentId: z.string().cuid(),
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().min(5).optional(),
  relationship: z.string().min(1).optional(),
});

export const parentsValidation = {
  createParentLinkSchema,
};
