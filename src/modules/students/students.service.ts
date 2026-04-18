import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import type { AssignStudentClassInput } from "./students.types";

type AuthActor = NonNullable<Request["authUser"]>;

const studentInclude = {
  class: {
    select: {
      id: true,
      name: true,
      createdAt: true,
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

type StudentRecord = Prisma.StudentProfileGetPayload<{
  include: typeof studentInclude;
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
    throw new AppError("You do not have permission to view students", 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access students in your active school", 403);
  }

  return actor.schoolId;
};

const assertStudentAccess = (actor: AuthActor, student: StudentRecord) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (canViewSchool(actor) && actor.schoolId === student.membership.schoolId) {
    return;
  }

  throw new AppError("You do not have permission to access this student", 403);
};

const serializeStudent = (student: StudentRecord) => ({
  id: student.id,
  admissionNumber: student.admissionNumber,
  createdAt: student.createdAt,
  class: student.class,
  membership: {
    id: student.membership.id,
    role: student.membership.role,
    status: student.membership.status,
    employeeId: student.membership.employeeId,
    admissionNumber: student.membership.admissionNumber,
    joinedAt: student.membership.joinedAt,
  },
  school: student.membership.school,
  user: student.membership.user,
});

const listStudents = async (actor: AuthActor, schoolId?: string) => {
  const targetSchoolId = resolveTargetSchoolId(actor, schoolId);

  const students = await prisma.studentProfile.findMany({
    where: {
      membership: {
        role: SchoolRole.STUDENT,
        status: MembershipStatus.ACTIVE,
        ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
      },
    },
    include: studentInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return students.map(serializeStudent);
};

const getStudentById = async (actor: AuthActor, studentId: string) => {
  const student = await prisma.studentProfile.findUnique({
    where: {
      id: studentId,
    },
    include: studentInclude,
  });

  if (!student) {
    throw new AppError("Student not found", 404);
  }

  assertStudentAccess(actor, student);

  return serializeStudent(student);
};

const assignClass = async (
  actor: AuthActor,
  studentId: string,
  payload: AssignStudentClassInput,
) => {
  if (!canManageSchool(actor)) {
    throw new AppError("You do not have permission to assign classes", 403);
  }

  const student = await prisma.studentProfile.findUnique({
    where: {
      id: studentId,
    },
    include: studentInclude,
  });

  if (!student) {
    throw new AppError("Student not found", 404);
  }

  assertStudentAccess(actor, student);

  if (payload.classId) {
    const targetClass = await prisma.class.findUnique({
      where: {
        id: payload.classId,
      },
    });

    if (!targetClass) {
      throw new AppError("Class not found", 404);
    }

    if (targetClass.schoolId !== student.membership.schoolId) {
      throw new AppError("Student and class must belong to the same school", 400);
    }
  }

  const updatedStudent = await prisma.studentProfile.update({
    where: {
      id: student.id,
    },
    data: {
      classId: payload.classId,
    },
    include: studentInclude,
  });

  return serializeStudent(updatedStudent);
};

export const studentsService = {
  listStudents,
  getStudentById,
  assignClass,
};
