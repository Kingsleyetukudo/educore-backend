import { z } from "zod";

export const createClassSchema = z.object({
  name: z.string().min(1),
  schoolId: z.string().cuid().optional(),
});

export const assignClassTeacherSchema = z.object({
  teacherId: z.string().cuid().nullable(),
});

export const manageClassStudentsSchema = z.object({
  studentIds: z.array(z.string().cuid()).min(1),
});

export const classesValidation = {
  createClassSchema,
  assignClassTeacherSchema,
  manageClassStudentsSchema,
};
