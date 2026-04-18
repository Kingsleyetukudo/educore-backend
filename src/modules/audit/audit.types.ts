import type { Prisma } from "@prisma/client";

export type CreateAuditLogInput = {
  action: string;
  entity: string;
  entityId?: string | null;
  schoolId?: string | null;
  actorId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export type ListAuditLogsFilters = {
  schoolId?: string;
  actorId?: string;
  action?: string;
  entity?: string;
  page?: number;
  limit?: number;
};
