import { z } from "zod";

export const cuidSchema = z.string().cuid();

export const commonParams = {
  schoolId: z.object({
    schoolId: cuidSchema,
  }),
  userId: z.object({
    userId: cuidSchema,
  }),
  membershipId: z.object({
    membershipId: cuidSchema,
  }),
  studentId: z.object({
    studentId: cuidSchema,
  }),
  teacherId: z.object({
    teacherId: cuidSchema,
  }),
  classId: z.object({
    classId: cuidSchema,
  }),
  paymentId: z.object({
    paymentId: cuidSchema,
  }),
  bookId: z.object({
    bookId: cuidSchema,
  }),
  messageId: z.object({
    messageId: cuidSchema,
  }),
  subscriptionId: z.object({
    subscriptionId: cuidSchema,
  }),
  fileId: z.object({
    fileId: cuidSchema,
  }),
};
