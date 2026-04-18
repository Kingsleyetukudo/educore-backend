import { PlatformRole, SchoolRole } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import {
  buildPaginatedResponse,
  getPagination,
} from "../../utils/pagination";
import { type AuthActor, resolveSchoolId } from "../../utils/school-access";
import type { CreateAuditLogInput, ListAuditLogsFilters } from "./audit.types";

const auditLogInclude = {
  actor: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      platformRole: true,
    },
  },
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} as const;

const serializeAuditLog = (
  log: Awaited<ReturnType<typeof prisma.auditLog.findMany>>[number],
) => ({
  id: log.id,
  action: log.action,
  entity: log.entity,
  entityId: log.entityId,
  metadata: log.metadata,
  createdAt: log.createdAt,
  actor: "actor" in log ? log.actor : undefined,
  school: "school" in log ? log.school : undefined,
});

const createAuditLog = async (payload: CreateAuditLogInput) => {
  await prisma.auditLog.create({
    data: {
      action: payload.action,
      entity: payload.entity,
      entityId: payload.entityId,
      actorId: payload.actorId,
      schoolId: payload.schoolId,
      metadata: payload.metadata,
    },
  });
};

const listAuditLogs = async (actor: AuthActor, filters: ListAuditLogsFilters) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN && actor.schoolRole !== SchoolRole.SCHOOL_ADMIN) {
    throw new AppError("You do not have permission to view audit logs", 403);
  }

  const schoolId = resolveSchoolId(
    actor,
    filters.schoolId,
    "You can only view audit logs for your active school",
  );
  const pagination = getPagination(filters);

  const where = {
    ...(schoolId ? { schoolId } : {}),
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.entity ? { entity: filters.entity } : {}),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: auditLogInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.auditLog.count({
      where,
    }),
  ]);

  return buildPaginatedResponse(
    logs.map(serializeAuditLog),
    total,
    pagination.page,
    pagination.limit,
  );
};

const auditActor = (actor: AuthActor) => ({
  actorId: actor.userId,
  schoolId: actor.schoolId,
});

export const auditService = {
  auditActor,
  createAuditLog,
  listAuditLogs,
};
