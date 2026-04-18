import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";

type AuthActor = NonNullable<Request["authUser"]>;

const teacherInclude = {
  classes: {
    select: {
      id: true,
      name: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc" as const,
    },
  },
  membership: {
    include: {
      school: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
      },
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      },
    },
  },
} as const;

type TeacherRecord = Prisma.TeacherProfileGetPayload<{
  include: typeof teacherInclude;
}>;

const canViewSchool = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN ||
  actor.schoolRole === SchoolRole.TEACHER;

const resolveTargetSchoolId = (actor: AuthActor, schoolId?: string) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return schoolId;
  }

  if (!canViewSchool(actor) || !actor.schoolId) {
    throw new AppError("You do not have permission to view teachers", 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access teachers in your active school", 403);
  }

  return actor.schoolId;
};

const assertTeacherAccess = (actor: AuthActor, teacher: TeacherRecord) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (canViewSchool(actor) && actor.schoolId === teacher.membership.schoolId) {
    return;
  }

  throw new AppError("You do not have permission to access this teacher", 403);
};

const serializeTeacher = (teacher: TeacherRecord) => ({
  id: teacher.id,
  createdAt: teacher.createdAt,
  classes: teacher.classes,
  membership: {
    id: teacher.membership.id,
    role: teacher.membership.role,
    status: teacher.membership.status,
    employeeId: teacher.membership.employeeId,
    joinedAt: teacher.membership.joinedAt,
  },
  school: teacher.membership.school,
  user: teacher.membership.user,
});

const listTeachers = async (actor: AuthActor, schoolId?: string) => {
  const targetSchoolId = resolveTargetSchoolId(actor, schoolId);

  const teachers = await prisma.teacherProfile.findMany({
    where: {
      membership: {
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
        ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
      },
    },
    include: teacherInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return teachers.map(serializeTeacher);
};

const getTeacherById = async (actor: AuthActor, teacherId: string) => {
  const teacher = await prisma.teacherProfile.findUnique({
    where: {
      id: teacherId,
    },
    include: teacherInclude,
  });

  if (!teacher) {
    throw new AppError("Teacher not found", 404);
  }

  assertTeacherAccess(actor, teacher);

  return serializeTeacher(teacher);
};

export const teachersService = {
  listTeachers,
  getTeacherById,
};
