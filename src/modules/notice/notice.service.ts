import { NoticeAudience, PlatformRole, SchoolRole } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { canManageSchool, type AuthActor, resolveSchoolId, requireSchoolManager } from "../../utils/school-access";
import type { CreateNoticeInput } from "./notice.types";

const roleAudienceMap: Partial<Record<SchoolRole, NoticeAudience>> = {
  [SchoolRole.SCHOOL_ADMIN]: NoticeAudience.ADMINS,
  [SchoolRole.TEACHER]: NoticeAudience.TEACHERS,
  [SchoolRole.STAFF]: NoticeAudience.STAFF,
  [SchoolRole.STUDENT]: NoticeAudience.STUDENTS,
  [SchoolRole.PARENT]: NoticeAudience.PARENTS,
};

const serializeNotice = (notice: Awaited<ReturnType<typeof prisma.notice.findMany>>[number]) => ({
  id: notice.id,
  title: notice.title,
  body: notice.body,
  audience: notice.audience,
  schoolId: notice.schoolId,
  createdById: notice.createdById,
  publishedAt: notice.publishedAt,
  expiresAt: notice.expiresAt,
  createdAt: notice.createdAt,
  updatedAt: notice.updatedAt,
});

const listNotices = async (actor: AuthActor, filters: { schoolId?: string; audience?: NoticeAudience }) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view notices");
  const now = new Date();
  const roleAudience = actor.schoolRole ? roleAudienceMap[actor.schoolRole] : undefined;

  const notices = await prisma.notice.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...(filters.audience ? { audience: filters.audience } : {}),
      ...(canManageSchool(actor) || actor.platformRole === PlatformRole.SUPERADMIN
        ? {}
        : {
            publishedAt: {
              lte: now,
            },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            audience: {
              in: [NoticeAudience.ALL, ...(roleAudience ? [roleAudience] : [])],
            },
          }),
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return notices.map(serializeNotice);
};

const createNotice = async (actor: AuthActor, payload: CreateNoticeInput) => {
  requireSchoolManager(actor);

  const schoolId = resolveSchoolId(actor, payload.schoolId);

  if (!schoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  if (payload.expiresAt && payload.publishedAt && new Date(payload.expiresAt) < new Date(payload.publishedAt)) {
    throw new AppError("expiresAt cannot be before publishedAt", 400);
  }

  const notice = await prisma.notice.create({
    data: {
      title: payload.title,
      body: payload.body,
      audience: payload.audience,
      schoolId,
      createdById: actor.userId,
      publishedAt: payload.publishedAt ? new Date(payload.publishedAt) : new Date(),
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : undefined,
    },
  });

  return serializeNotice(notice);
};

export const noticeService = {
  listNotices,
  createNotice,
};
