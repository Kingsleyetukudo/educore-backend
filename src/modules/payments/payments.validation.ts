import { PaymentStatus } from "@prisma/client";
import { z } from "zod";

export const createPaymentSchema = z.object({
  studentId: z.string().cuid(),
  amount: z.number().positive(),
  reference: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.nativeEnum(PaymentStatus),
});

export const paymentsValidation = {
  createPaymentSchema,
  updatePaymentStatusSchema,
};
