import { PaymentStatus, PlatformRole, Prisma, SchoolRole, SubscriptionStatus } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { auditService } from "../audit/audit.service";
import { buildPaginatedResponse, getPagination } from "../../utils/pagination";
import { type AuthActor, resolveSchoolId } from "../../utils/school-access";
import type {
  CreateSubscriptionInput,
  CreateSubscriptionPaymentInput,
  ListSubscriptionsFilters,
  UpdateSubscriptionInput,
} from "./subscriptions.types";

const subscriptionInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
    },
  },
  payments: {
    orderBy: {
      createdAt: "desc" as const,
    },
    take: 5,
  },
} as const;

type SubscriptionRecord = Prisma.SchoolSubscriptionGetPayload<{
  include: typeof subscriptionInclude;
}>;

const parseDate = (value?: string | null) => {
  if (value === null) {
    return null;
  }

  return value ? new Date(value) : undefined;
};

const serializeSubscription = (subscription: SubscriptionRecord) => ({
  id: subscription.id,
  plan: subscription.plan,
  status: subscription.status,
  amount: subscription.amount,
  currency: subscription.currency,
  startsAt: subscription.startsAt,
  endsAt: subscription.endsAt,
  trialEndsAt: subscription.trialEndsAt,
  canceledAt: subscription.canceledAt,
  notes: subscription.notes,
  createdAt: subscription.createdAt,
  updatedAt: subscription.updatedAt,
  school: subscription.school,
  recentPayments: subscription.payments,
});

const requireSuperadmin = (actor: AuthActor) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN) {
    throw new AppError("Only superadmin can manage subscriptions", 403);
  }
};

const listSubscriptions = async (actor: AuthActor, filters: ListSubscriptionsFilters) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN && actor.schoolRole !== SchoolRole.SCHOOL_ADMIN) {
    throw new AppError("You do not have permission to view subscriptions", 403);
  }

  const schoolId = resolveSchoolId(
    actor,
    filters.schoolId,
    "You can only view subscriptions for your active school",
  );
  const pagination = getPagination(filters);
  const where: Prisma.SchoolSubscriptionWhereInput = {
    ...(schoolId ? { schoolId } : {}),
    ...(filters.plan ? { plan: filters.plan } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };

  const [subscriptions, total] = await Promise.all([
    prisma.schoolSubscription.findMany({
      where,
      include: subscriptionInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.schoolSubscription.count({ where }),
  ]);

  return buildPaginatedResponse(
    subscriptions.map(serializeSubscription),
    total,
    pagination.page,
    pagination.limit,
  );
};

const createSubscription = async (actor: AuthActor, payload: CreateSubscriptionInput) => {
  requireSuperadmin(actor);

  const school = await prisma.school.findUnique({
    where: {
      id: payload.schoolId,
    },
  });

  if (!school) {
    throw new AppError("School not found", 404);
  }

  const subscription = await prisma.schoolSubscription.create({
    data: {
      schoolId: payload.schoolId,
      plan: payload.plan,
      status: payload.status ?? SubscriptionStatus.TRIALING,
      amount: payload.amount,
      currency: payload.currency ?? "NGN",
      startsAt: parseDate(payload.startsAt) ?? new Date(),
      endsAt: parseDate(payload.endsAt),
      trialEndsAt: parseDate(payload.trialEndsAt),
      notes: payload.notes,
    },
    include: subscriptionInclude,
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "subscription.created",
    entity: "SchoolSubscription",
    entityId: subscription.id,
    schoolId: subscription.school.id,
    metadata: {
      plan: subscription.plan,
      status: subscription.status,
      amount: subscription.amount,
    },
  });

  return serializeSubscription(subscription);
};

const updateSubscription = async (
  actor: AuthActor,
  subscriptionId: string,
  payload: UpdateSubscriptionInput,
) => {
  requireSuperadmin(actor);

  const existingSubscription = await prisma.schoolSubscription.findUnique({
    where: {
      id: subscriptionId,
    },
  });

  if (!existingSubscription) {
    throw new AppError("Subscription not found", 404);
  }

  const data: Prisma.SchoolSubscriptionUpdateInput = {
    plan: payload.plan,
    status: payload.status,
    amount: payload.amount,
    currency: payload.currency,
    startsAt: payload.startsAt ? new Date(payload.startsAt) : undefined,
    endsAt: parseDate(payload.endsAt),
    trialEndsAt: parseDate(payload.trialEndsAt),
    canceledAt: parseDate(payload.canceledAt),
    notes: payload.notes,
  };

  const subscription = await prisma.schoolSubscription.update({
    where: {
      id: subscriptionId,
    },
    data,
    include: subscriptionInclude,
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "subscription.updated",
    entity: "SchoolSubscription",
    entityId: subscription.id,
    schoolId: subscription.school.id,
    metadata: {
      previousStatus: existingSubscription.status,
      nextStatus: subscription.status,
      previousPlan: existingSubscription.plan,
      nextPlan: subscription.plan,
    },
  });

  return serializeSubscription(subscription);
};

const createSubscriptionPayment = async (
  actor: AuthActor,
  subscriptionId: string,
  payload: CreateSubscriptionPaymentInput,
) => {
  requireSuperadmin(actor);

  const subscription = await prisma.schoolSubscription.findUnique({
    where: {
      id: subscriptionId,
    },
  });

  if (!subscription) {
    throw new AppError("Subscription not found", 404);
  }

  const payment = await prisma.subscriptionPayment.create({
    data: {
      subscriptionId,
      schoolId: subscription.schoolId,
      amount: payload.amount,
      currency: payload.currency ?? subscription.currency,
      status: payload.status ?? PaymentStatus.PENDING,
      reference: payload.reference,
      paidAt: payload.paidAt ? new Date(payload.paidAt) : undefined,
    },
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "subscription.payment_created",
    entity: "SubscriptionPayment",
    entityId: payment.id,
    schoolId: payment.schoolId,
    metadata: {
      subscriptionId,
      status: payment.status,
      amount: payment.amount,
      reference: payment.reference,
    },
  });

  return payment;
};

export const subscriptionsService = {
  createSubscription,
  createSubscriptionPayment,
  listSubscriptions,
  updateSubscription,
};
