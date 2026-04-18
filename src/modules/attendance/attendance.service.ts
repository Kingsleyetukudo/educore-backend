import { PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import type {
  AttendanceSummaryFilters,
  ListAttendanceFilters,
  MarkAttendanceInput,
} from "./attendance.types";

type AuthActor = NonNullable<Request["authUser"]>;

const attendanceInclude = {
  student: {
    include: {
      class: {
        select: {
          id: true,
          name: true,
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
            },
          },
        },
      },
    },
  },
} as const;

type AttendanceRecord = Prisma.AttendanceGetPayload<{
  include: typeof attendanceInclude;
}>;

const classAccessInclude = {
  teacher: {
    include: {
      membership: {
        select: {
          userId: true,
        },
      },
    },
  },
} as const;

type ClassAccessRecord = Prisma.ClassGetPayload<{
  include: typeof classAccessInclude;
}>;

const normalizeDate = (value: string | Date) => {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("Invalid attendance date", 400);
  }

  parsed.setUTCHours(0, 0, 0, 0);

  return parsed;
};

const normalizeDateRange = (dateFrom?: string, dateTo?: string) => {
  const from = dateFrom ? normalizeDate(dateFrom) : undefined;
  const to = dateTo ? normalizeDate(dateTo) : undefined;

  if (from && to && from > to) {
    throw new AppError("dateFrom cannot be greater than dateTo", 400);
  }

  return {
    from,
    to,
  };
};

const canManageSchool = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN;

const canViewAttendance = (actor: AuthActor) =>
  canManageSchool(actor) || actor.schoolRole === SchoolRole.TEACHER;

const assertTeacherOwnsClass = (actor: AuthActor, classRecord: ClassAccessRecord) => {
  if (canManageSchool(actor) || actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (
    actor.schoolRole === SchoolRole.TEACHER &&
    actor.schoolId === classRecord.schoolId &&
    classRecord.teacher?.membership.userId === actor.userId
  ) {
    return;
  }

  throw new AppError("You do not have permission to manage this class", 403);
};

const resolveSchoolFilter = (actor: AuthActor, schoolId?: string) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return schoolId;
  }

  if (!canViewAttendance(actor) || !actor.schoolId) {
    throw new AppError("You do not have permission to view attendance", 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access attendance in your active school", 403);
  }

  return actor.schoolId;
};

const serializeAttendance = (attendance: AttendanceRecord) => ({
  id: attendance.id,
  date: attendance.date,
  status: attendance.status,
  createdAt: attendance.createdAt,
  student: {
    id: attendance.student.id,
    admissionNumber: attendance.student.admissionNumber,
    class: attendance.student.class,
    school: attendance.student.membership.school,
    user: attendance.student.membership.user,
  },
});

const buildAttendanceWhere = (
  actor: AuthActor,
  filters: ListAttendanceFilters | AttendanceSummaryFilters,
): Prisma.AttendanceWhereInput => {
  const schoolId = resolveSchoolFilter(actor, filters.schoolId);
  const exactDate = "date" in filters && filters.date ? normalizeDate(filters.date) : undefined;
  const range = normalizeDateRange(filters.dateFrom, filters.dateTo);

  return {
    ...(exactDate ? { date: exactDate } : {}),
    ...(!exactDate && (range.from || range.to)
      ? {
          date: {
            ...(range.from ? { gte: range.from } : {}),
            ...(range.to ? { lte: range.to } : {}),
          },
        }
      : {}),
    ...("studentId" in filters && filters.studentId ? { studentId: filters.studentId } : {}),
    student: {
      ...("classId" in filters && filters.classId ? { classId: filters.classId } : {}),
      membership: {
        ...(schoolId ? { schoolId } : {}),
      },
      ...(actor.schoolRole === SchoolRole.TEACHER && actor.platformRole !== PlatformRole.SUPERADMIN
        ? {
            class: {
              teacher: {
                membership: {
                  userId: actor.userId,
                },
              },
            },
          }
        : {}),
    },
  };
};

const listAttendance = async (actor: AuthActor, filters: ListAttendanceFilters) => {
  const records = await prisma.attendance.findMany({
    where: buildAttendanceWhere(actor, filters),
    include: attendanceInclude,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  return records.map(serializeAttendance);
};

const getSummary = async (actor: AuthActor, filters: AttendanceSummaryFilters) => {
  const records = await prisma.attendance.findMany({
    where: buildAttendanceWhere(actor, filters),
    include: {
      student: {
        select: {
          class: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      date: "asc",
    },
  });

  const summary = {
    totalRecords: records.length,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    byDate: {} as Record<string, { total: number; present: number; absent: number; late: number }>,
    byClass: {} as Record<string, { classId: string | null; className: string; total: number }>,
  };

  for (const record of records) {
    if (record.status === "PRESENT") {
      summary.presentCount += 1;
    }

    if (record.status === "ABSENT") {
      summary.absentCount += 1;
    }

    if (record.status === "LATE") {
      summary.lateCount += 1;
    }

    const dateKey = record.date.toISOString().slice(0, 10);
    const classId = record.student.class?.id ?? null;
    const className = record.student.class?.name ?? "Unassigned";
    const classKey = classId ?? "unassigned";

    summary.byDate[dateKey] ??= {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
    };

    summary.byDate[dateKey].total += 1;
    summary.byDate[dateKey][record.status.toLowerCase() as "present" | "absent" | "late"] += 1;

    summary.byClass[classKey] ??= {
      classId,
      className,
      total: 0,
    };

    summary.byClass[classKey].total += 1;
  }

  return {
    ...summary,
    attendanceRate:
      summary.totalRecords === 0
        ? 0
        : Number(((summary.presentCount / summary.totalRecords) * 100).toFixed(2)),
    byDate: Object.entries(summary.byDate).map(([date, value]) => ({
      date,
      ...value,
    })),
    byClass: Object.values(summary.byClass),
  };
};

const markAttendance = async (actor: AuthActor, payload: MarkAttendanceInput) => {
  if (!canViewAttendance(actor)) {
    throw new AppError("You do not have permission to mark attendance", 403);
  }

  const classRecord = await prisma.class.findUnique({
    where: {
      id: payload.classId,
    },
    include: classAccessInclude,
  });

  if (!classRecord) {
    throw new AppError("Class not found", 404);
  }

  if (actor.platformRole !== PlatformRole.SUPERADMIN && actor.schoolId !== classRecord.schoolId) {
    throw new AppError("You can only manage attendance in your active school", 403);
  }

  assertTeacherOwnsClass(actor, classRecord);

  const date = normalizeDate(payload.date);
  const studentIds = [...new Set(payload.records.map((record) => record.studentId))];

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
      student.classId !== classRecord.id || student.membership.schoolId !== classRecord.schoolId,
  );

  if (invalidStudent) {
    throw new AppError("All students must already belong to the selected class", 400);
  }

  const attendance = await prisma.$transaction(async (tx) => {
    const savedRecords = [];

    for (const record of payload.records) {
      const saved = await tx.attendance.upsert({
        where: {
          studentId_date: {
            studentId: record.studentId,
            date,
          },
        },
        update: {
          status: record.status,
        },
        create: {
          studentId: record.studentId,
          date,
          status: record.status,
        },
        include: attendanceInclude,
      });

      savedRecords.push(saved);
    }

    return savedRecords;
  });

  return attendance.map(serializeAttendance);
};

export const attendanceService = {
  listAttendance,
  getSummary,
  markAttendance,
};
