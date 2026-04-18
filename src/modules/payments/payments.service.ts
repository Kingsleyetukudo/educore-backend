import { PaymentStatus, Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { type AuthActor, resolveSchoolId, requireSchoolManager } from "../../utils/school-access";
import type { CreatePaymentInput, UpdatePaymentStatusInput } from "./payments.types";

const paymentInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  student: {
    include: {
      membership: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
        },
      },
    },
  },
} as const;

type PaymentRecord = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude;
}>;

const serializePayment = (payment: PaymentRecord) => ({
  id: payment.id,
  amount: payment.amount,
  status: payment.status,
  reference: payment.reference,
  description: payment.description,
  paidAt: payment.paidAt,
  createdAt: payment.createdAt,
  school: payment.school,
  student: {
    id: payment.student.id,
    admissionNumber: payment.student.admissionNumber,
    user: payment.student.membership.user,
  },
});

const assertPaymentAccess = (actor: AuthActor, payment: PaymentRecord) => {
  if (actor.platformRole === "SUPERADMIN") {
    return;
  }

  if (actor.schoolId === payment.schoolId) {
    return;
  }

  throw new AppError("You do not have permission to access this payment", 403);
};

const listPayments = async (
  actor: AuthActor,
  filters: { schoolId?: string; studentId?: string; status?: PaymentStatus },
) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view payments");

  const payments = await prisma.payment.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    include: paymentInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return payments.map(serializePayment);
};

const createPayment = async (actor: AuthActor, payload: CreatePaymentInput) => {
  requireSchoolManager(actor);

  const student = await prisma.studentProfile.findUnique({
    where: {
      id: payload.studentId,
    },
    include: {
      membership: true,
    },
  });

  if (!student) {
    throw new AppError("Student not found", 404);
  }

  const schoolId = resolveSchoolId(actor, student.membership.schoolId);

  if (!schoolId || schoolId !== student.membership.schoolId) {
    throw new AppError("You can only create payments for students in your school", 403);
  }

  const payment = await prisma.payment.create({
    data: {
      studentId: student.id,
      schoolId,
      amount: payload.amount,
      reference: payload.reference ?? `EDU-${randomUUID()}`,
      description: payload.description,
      status: PaymentStatus.PENDING,
    },
    include: paymentInclude,
  });

  return serializePayment(payment);
};

const updatePaymentStatus = async (
  actor: AuthActor,
  paymentId: string,
  payload: UpdatePaymentStatusInput,
) => {
  requireSchoolManager(actor);

  const existingPayment = await prisma.payment.findUnique({
    where: {
      id: paymentId,
    },
    include: paymentInclude,
  });

  if (!existingPayment) {
    throw new AppError("Payment not found", 404);
  }

  assertPaymentAccess(actor, existingPayment);

  const payment = await prisma.payment.update({
    where: {
      id: existingPayment.id,
    },
    data: {
      status: payload.status,
      paidAt: payload.status === PaymentStatus.SUCCESS ? new Date() : null,
    },
    include: paymentInclude,
  });

  return serializePayment(payment);
};

export const paymentsService = {
  listPayments,
  createPayment,
  updatePaymentStatus,
};
