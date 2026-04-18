import { PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import type {
  ListResultsFilters,
  RecordResultsInput,
  ResultsSummaryFilters,
} from "./results.types";

type AuthActor = NonNullable<Request["authUser"]>;

const resultInclude = {
  class: {
    select: {
      id: true,
      name: true,
      schoolId: true,
      teacher: {
        include: {
          membership: {
            select: {
              userId: true,
            },
          },
        },
      },
    },
  },
  student: {
    include: {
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

type ResultRecord = Prisma.ResultGetPayload<{
  include: typeof resultInclude;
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

const canManageSchool = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN;

const canViewResults = (actor: AuthActor) =>
  canManageSchool(actor) || actor.schoolRole === SchoolRole.TEACHER;

const resolveSchoolFilter = (actor: AuthActor, schoolId?: string) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return schoolId;
  }

  if (!canViewResults(actor) || !actor.schoolId) {
    throw new AppError("You do not have permission to view results", 403);
  }

  if (schoolId && schoolId !== actor.schoolId) {
    throw new AppError("You can only access results in your active school", 403);
  }

  return actor.schoolId;
};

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

  throw new AppError("You do not have permission to manage results for this class", 403);
};

const serializeResult = (result: ResultRecord) => ({
  id: result.id,
  subject: result.subject,
  score: result.score,
  academicSession: result.academicSession,
  term: result.term,
  assessmentType: result.assessmentType,
  createdAt: result.createdAt,
  class: {
    id: result.class.id,
    name: result.class.name,
    schoolId: result.class.schoolId,
  },
  student: {
    id: result.student.id,
    admissionNumber: result.student.admissionNumber,
    school: result.student.membership.school,
    user: result.student.membership.user,
  },
});

const buildResultsWhere = (
  actor: AuthActor,
  filters: ListResultsFilters | ResultsSummaryFilters,
): Prisma.ResultWhereInput => {
  const schoolId = resolveSchoolFilter(actor, filters.schoolId);

  return {
    ...(filters.classId ? { classId: filters.classId } : {}),
    ...("studentId" in filters && filters.studentId ? { studentId: filters.studentId } : {}),
    ...(filters.subject ? { subject: filters.subject } : {}),
    ...(filters.academicSession ? { academicSession: filters.academicSession } : {}),
    ...(filters.term ? { term: filters.term } : {}),
    ...(filters.assessmentType ? { assessmentType: filters.assessmentType } : {}),
    class: {
      ...(schoolId ? { schoolId } : {}),
      ...(actor.schoolRole === SchoolRole.TEACHER && actor.platformRole !== PlatformRole.SUPERADMIN
        ? {
            teacher: {
              membership: {
                userId: actor.userId,
              },
            },
          }
        : {}),
    },
  };
};

const listResults = async (actor: AuthActor, filters: ListResultsFilters) => {
  const results = await prisma.result.findMany({
    where: buildResultsWhere(actor, filters),
    include: resultInclude,
    orderBy: [
      { academicSession: "desc" },
      { term: "asc" },
      { subject: "asc" },
      { createdAt: "desc" },
    ],
  });

  return results.map(serializeResult);
};

const getSummary = async (actor: AuthActor, filters: ResultsSummaryFilters) => {
  const records = await prisma.result.findMany({
    where: buildResultsWhere(actor, filters),
    include: {
      class: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const subjectSummary = {} as Record<
    string,
    { subject: string; total: number; sum: number; average: number }
  >;
  let highestScore = 0;
  let lowestScore = records.length > 0 ? 100 : 0;
  let passedCount = 0;
  let totalScore = 0;

  for (const record of records) {
    totalScore += record.score;
    highestScore = Math.max(highestScore, record.score);
    lowestScore = Math.min(lowestScore, record.score);

    if (record.score >= 50) {
      passedCount += 1;
    }

    subjectSummary[record.subject] ??= {
      subject: record.subject,
      total: 0,
      sum: 0,
      average: 0,
    };

    subjectSummary[record.subject].total += 1;
    subjectSummary[record.subject].sum += record.score;
  }

  const bySubject = Object.values(subjectSummary).map((item) => ({
    subject: item.subject,
    total: item.total,
    average: Number((item.sum / item.total).toFixed(2)),
  }));

  return {
    totalRecords: records.length,
    averageScore: records.length === 0 ? 0 : Number((totalScore / records.length).toFixed(2)),
    highestScore,
    lowestScore,
    passedCount,
    failedCount: records.length - passedCount,
    passRate: records.length === 0 ? 0 : Number(((passedCount / records.length) * 100).toFixed(2)),
    bySubject,
  };
};

const recordResults = async (actor: AuthActor, payload: RecordResultsInput) => {
  if (!canViewResults(actor)) {
    throw new AppError("You do not have permission to record results", 403);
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
    throw new AppError("You can only manage results in your active school", 403);
  }

  assertTeacherOwnsClass(actor, classRecord);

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

  const normalizedSubject = payload.subject.trim();
  const normalizedSession = payload.academicSession.trim();

  const results = await prisma.$transaction(async (tx) => {
    const savedResults = [];

    for (const record of payload.records) {
      const saved = await tx.result.upsert({
        where: {
          studentId_classId_subject_academicSession_term_assessmentType: {
            studentId: record.studentId,
            classId: classRecord.id,
            subject: normalizedSubject,
            academicSession: normalizedSession,
            term: payload.term,
            assessmentType: payload.assessmentType,
          },
        },
        update: {
          score: record.score,
        },
        create: {
          classId: classRecord.id,
          studentId: record.studentId,
          subject: normalizedSubject,
          score: record.score,
          academicSession: normalizedSession,
          term: payload.term,
          assessmentType: payload.assessmentType,
        },
        include: resultInclude,
      });

      savedResults.push(saved);
    }

    return savedResults;
  });

  return results.map(serializeResult);
};

export const resultsService = {
  listResults,
  getSummary,
  recordResults,
};
