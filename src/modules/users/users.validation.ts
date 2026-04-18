import { MembershipStatus, SchoolRole } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";

export const createSchoolUserSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().min(5).optional(),
    role: z.nativeEnum(SchoolRole),
    schoolId: z.string().cuid().optional(),
    employeeId: z.string().min(1).optional(),
    admissionNumber: z.string().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === SchoolRole.STUDENT && !value.admissionNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["admissionNumber"],
        message: "admissionNumber is required for student accounts",
      });
    }
  });

export const listUsersQuerySchema = z.object({
  schoolId: z.string().cuid().optional(),
  role: z.nativeEnum(SchoolRole).optional(),
  status: z.nativeEnum(MembershipStatus).optional(),
  search: z.string().min(1).optional(),
  ...paginationQuerySchema,
});

export const updateMembershipStatusSchema = z.object({
  status: z.nativeEnum(MembershipStatus),
});

export const updateUserActiveSchema = z.object({
  isActive: z.boolean(),
});

export const usersValidation = {
  createSchoolUserSchema,
  listUsersQuerySchema,
  updateMembershipStatusSchema,
  updateUserActiveSchema,
};
