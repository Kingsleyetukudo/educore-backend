import { PaymentStatus, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";

const dateString = z.string().datetime();

export const listSubscriptionsQuerySchema = z.object({
  schoolId: z.string().cuid().optional(),
  plan: z.nativeEnum(SubscriptionPlan).optional(),
  status: z.nativeEnum(SubscriptionStatus).optional(),
  ...paginationQuerySchema,
});

export const createSubscriptionSchema = z.object({
  schoolId: z.string().cuid(),
  plan: z.nativeEnum(SubscriptionPlan),
  status: z.nativeEnum(SubscriptionStatus).optional(),
  amount: z.number().nonnegative(),
  currency: z.string().min(3).max(3).optional(),
  startsAt: dateString.optional(),
  endsAt: dateString.optional(),
  trialEndsAt: dateString.optional(),
  notes: z.string().min(1).optional(),
});

export const updateSubscriptionSchema = z.object({
  plan: z.nativeEnum(SubscriptionPlan).optional(),
  status: z.nativeEnum(SubscriptionStatus).optional(),
  amount: z.number().nonnegative().optional(),
  currency: z.string().min(3).max(3).optional(),
  startsAt: dateString.optional(),
  endsAt: dateString.optional().nullable(),
  trialEndsAt: dateString.optional().nullable(),
  canceledAt: dateString.optional().nullable(),
  notes: z.string().min(1).optional().nullable(),
});

export const createSubscriptionPaymentSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().min(3).max(3).optional(),
  status: z.nativeEnum(PaymentStatus).optional(),
  reference: z.string().min(1),
  paidAt: dateString.optional(),
});

export const subscriptionsValidation = {
  createSubscriptionPaymentSchema,
  createSubscriptionSchema,
  listSubscriptionsQuerySchema,
  updateSubscriptionSchema,
};
