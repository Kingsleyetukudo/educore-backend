import type { PaymentStatus } from "@prisma/client";

export interface CreatePaymentInput {
  studentId: string;
  amount: number;
  reference?: string;
  description?: string;
}

export interface UpdatePaymentStatusInput {
  status: PaymentStatus;
}
