import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import type {
  AssignClassTeacherInput,
  CreateClassInput,
  ManageClassStudentsInput,
} from "./classes.types";

type AuthActor = NonNullable<Request["authUser"]>;

const classInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
    },
  },
  teacher: {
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
              isActive: true,
            },
          },
        },
      },
    },
  },
  students: {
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
              isActive: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc" as const,
    },
  },
  _count: {
    select: {
      students: true,
      results: true,
    },
  },
} as const;

type ClassRecord = Prisma.ClassGetPayload<{
  include: typeof classInclude;
}>;

const canManageSchool = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN;

const canViewSchool = (actor: AuthActor) =>
  canManageSchool(actor) || actor.schoolRole === SchoolRole.TEACHER;

const resolveTargetSchoolId = (actor: AuthActor, schoolId?: string) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return schoolId;
  }

  if (!canViewSchool(actor) || !actor.schoolId) {
    throw new AppError("You do not have permission to view classes", 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access classes in your active school", 403);
  }

  return actor.schoolId;
};

const assertClassAccess = (actor: AuthActor, classRecord: ClassRecord) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (canViewSchool(actor) && actor.schoolId === classRecord.schoolId) {
    return;
  }

  throw new AppError("You do not have permission to access this class", 403);
};

const serializeClass = (classRecord: ClassRecord) => ({
  id: classRecord.id,
  name: classRecord.name,
  createdAt: classRecord.createdAt,
  school: classRecord.school,
  teacher: classRecord.teacher
    ? {
        id: classRecord.teacher.id,
        createdAt: classRecord.teacher.createdAt,
        user: classRecord.teacher.membership.user,
        membership: {
          id: classRecord.teacher.membership.id,
          employeeId: classRecord.teacher.membership.employeeId,
          status: classRecord.teacher.membership.status,
        },
      }
    : null,
  studentsCount: classRecord._count.students,
  resultsCount: classRecord._count.results,
  students: classRecord.students.map((student) => ({
    id: student.id,
    admissionNumber: student.admissionNumber,
    user: student.membership.user,
    membership: {
      id: student.membership.id,
      status: student.membership.status,
      admissionNumber: student.membership.admissionNumber,
    },
  })),
});

const listClasses = async (actor: AuthActor, schoolId?: string) => {
  const targetSchoolId = resolveTargetSchoolId(actor, schoolId);

  const classes = await prisma.class.findMany({
    where: {
      ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
    },
    include: classInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return classes.map(serializeClass);
};

const getClassById = async (actor: AuthActor, classId: string) => {
  const classRecord = await prisma.class.findUnique({
    where: {
      id: classId,
    },
    include: classInclude,
  });

  if (!classRecord) {
    throw new AppError("Class not found", 404);
  }

  assertClassAccess(actor, classRecord);

  return serializeClass(classRecord);
};

const createClass = async (actor: AuthActor, payload: CreateClassInput) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to create classes", 403);
  }

  const schoolId =
    actor.platformRole === PlatformRole.SUPERADMIN ? payload.schoolId : actor.schoolId;

  if (!schoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  if (
    actor.platformRole !== PlatformRole.SUPERADMIN &&
    actor.schoolId &&
    schoolId !== actor.schoolId
  ) {
    throw new AppError("You can only create classes in your active school", 403);
  }

  const school = await prisma.school.findUnique({
    where: {
      id: schoolId,
    },
  });

  if (!school) {
    throw new AppError("School not found", 404);
  }

  const createdClass = await prisma.class.create({
    data: {
      name: payload.name,
      schoolId,
    },
    include: classInclude,
  });

  return serializeClass(createdClass);
};

const assignTeacher = async (
  actor: AuthActor,
  classId: string,
  payload: AssignClassTeacherInput,
) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to assign teachers", 403);
  }

  const classRecord = await prisma.class.findUnique({
    where: {
      id: classId,
    },
    include: classInclude,
  });

  if (!classRecord) {
    throw new AppError("Class not found", 404);
  }

  assertClassAccess(actor, classRecord);

  if (payload.teacherId) {
    const teacher = await prisma.teacherProfile.findUnique({
      where: {
        id: payload.teacherId,
      },
      include: {
        membership: true,
      },
    });

    if (!teacher) {
      throw new AppError("Teacher not found", 404);
    }

    if (teacher.membership.schoolId !== classRecord.schoolId) {
      throw new AppError("Teacher and class must belong to the same school", 400);
    }

    if (
      teacher.membership.role !== SchoolRole.TEACHER ||
      teacher.membership.status !== MembershipStatus.ACTIVE
    ) {
      throw new AppError("Teacher membership is not active", 400);
    }
  }

  const updatedClass = await prisma.class.update({
    where: {
      id: classRecord.id,
    },
    data: {
      teacherId: payload.teacherId,
    },
    include: classInclude,
  });

  return serializeClass(updatedClass);
};

const addStudents = async (
  actor: AuthActor,
  classId: string,
  payload: ManageClassStudentsInput,
) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to manage class students", 403);
  }

  const classRecord = await prisma.class.findUnique({
    where: {
      id: classId,
    },
    include: classInclude,
  });

  if (!classRecord) {
    throw new AppError("Class not found", 404);
  }

  assertClassAccess(actor, classRecord);

  const studentIds = [...new Set(payload.studentIds)];
  const students = await prisma.studentProfile.findMany({
    where: {
      id: {
        in: studentIds,
      },
    },
    include: {
      membership: true,
    },
  });

  if (students.length !== studentIds.length) {
    throw new AppError("One or more students were not found", 404);
  }

  const invalidStudent = students.find(
    (student) =>
      student.membership.schoolId !== classRecord.schoolId ||
      student.membership.role !== SchoolRole.STUDENT ||
      student.membership.status !== MembershipStatus.ACTIVE,
  );

  if (invalidStudent) {
    throw new AppError("All students must belong to the same school with active student status", 400);
  }

  await prisma.studentProfile.updateMany({
    where: {
      id: {
        in: studentIds,
      },
    },
    data: {
      classId: classRecord.id,
    },
  });

  return getClassById(actor, classRecord.id);
};

const removeStudents = async (
  actor: AuthActor,
  classId: string,
  payload: ManageClassStudentsInput,
) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to manage class students", 403);
  }

  const classRecord = await prisma.class.findUnique({
    where: {
      id: classId,
    },
    include: classInclude,
  });

  if (!classRecord) {
    throw new AppError("Class not found", 404);
  }

  assertClassAccess(actor, classRecord);

  await prisma.studentProfile.updateMany({
    where: {
      id: {
        in: payload.studentIds,
      },
      classId: classRecord.id,
    },
    data: {
      classId: null,
    },
  });

  return getClassById(actor, classRecord.id);
};

export const classesService = {
  listClasses,
  getClassById,
  createClass,
  assignTeacher,
  addStudents,
  removeStudents,
};
