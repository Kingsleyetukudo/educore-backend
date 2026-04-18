import { AcademicTerm, AssessmentType } from "@prisma/client";
import { z } from "zod";

const optionalCuid = z.string().cuid().optional();

export const listResultsQuerySchema = z.object({
  classId: optionalCuid,
  studentId: optionalCuid,
  schoolId: optionalCuid,
  subject: z.string().min(1).optional(),
  academicSession: z.string().min(3).optional(),
  term: z.nativeEnum(AcademicTerm).optional(),
  assessmentType: z.nativeEnum(AssessmentType).optional(),
});

export const resultsSummaryQuerySchema = listResultsQuerySchema.omit({
  studentId: true,
});

export const recordResultsSchema = z.object({
  classId: z.string().cuid(),
  subject: z.string().min(1),
  academicSession: z.string().min(3),
  term: z.nativeEnum(AcademicTerm),
  assessmentType: z.nativeEnum(AssessmentType),
  records: z
    .array(
      z.object({
        studentId: z.string().cuid(),
        score: z.number().finite().min(0).max(100),
      }),
    )
    .min(1),
});

export const resultsValidation = {
  listResultsQuerySchema,
  resultsSummaryQuerySchema,
  recordResultsSchema,
};
