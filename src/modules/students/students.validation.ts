import { z } from "zod";

export const assignStudentClassSchema = z.object({
  classId: z.string().cuid().nullable(),
});

export const studentsValidation = {
  assignStudentClassSchema,
};
