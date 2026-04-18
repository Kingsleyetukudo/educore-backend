import { SchoolStatus } from "@prisma/client";
import { z } from "zod";

export const createSchoolSchema = z.object({
  name: z.string().min(2),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug can contain lowercase letters, numbers, and hyphens only"),
  email: z.string().email(),
  phone: z.string().min(5).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  country: z.string().min(2).optional(),
  schoolAdmin: z.object({
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().min(5).optional(),
  }),
});

export const updateSchoolStatusSchema = z.object({
  status: z.nativeEnum(SchoolStatus),
});

export const schoolsValidation = {
  createSchoolSchema,
  updateSchoolStatusSchema,
};
