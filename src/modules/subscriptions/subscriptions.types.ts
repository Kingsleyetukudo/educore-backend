import type { PaymentStatus, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";

export type ListSubscriptionsFilters = {
  schoolId?: string;
  plan?: SubscriptionPlan;
  status?: SubscriptionStatus;
  page?: number;
  limit?: number;
};

export type CreateSubscriptionInput = {
  schoolId: string;
  plan: SubscriptionPlan;
  status?: SubscriptionStatus;
  amount: number;
  currency?: string;
  startsAt?: string;
  endsAt?: string;
  trialEndsAt?: string;
  notes?: string;
};

export type UpdateSubscriptionInput = Partial<Omit<CreateSubscriptionInput, "schoolId">> & {
  canceledAt?: string | null;
};

export type CreateSubscriptionPaymentInput = {
  amount: number;
  currency?: string;
  status?: PaymentStatus;
  reference: string;
  paidAt?: string;
};
