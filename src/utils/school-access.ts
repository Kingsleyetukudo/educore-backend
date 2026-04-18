import { PlatformRole, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { AppError } from "../middlewares/error.middleware";

export type AuthActor = NonNullable<Request["authUser"]>;

export const canManageSchool = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN;

export const canViewSchoolData = (actor: AuthActor) =>
  canManageSchool(actor) ||
  actor.schoolRole === SchoolRole.TEACHER ||
  actor.schoolRole === SchoolRole.STAFF ||
  actor.schoolRole === SchoolRole.STUDENT ||
  actor.schoolRole === SchoolRole.PARENT;

export const resolveSchoolId = (
  actor: AuthActor,
  schoolId?: string,
  message = "You do not have permission to access this school",
) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return schoolId;
  }

  if (!actor.schoolId || !canViewSchoolData(actor)) {
    throw new AppError(message, 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access data in your active school", 403);
  }

  return actor.schoolId;
};

export const requireSchoolManager = (actor: AuthActor) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to perform this action", 403);
  }
};
