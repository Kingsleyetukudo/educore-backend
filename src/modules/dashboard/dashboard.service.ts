import { PlatformRole, SchoolRole } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { type AuthActor, resolveSchoolId } from "../../utils/school-access";
import type { CountByName, SchoolDashboardFilters } from "./dashboard.types";

const increment = (counts: CountByName, key: string, amount = 1) => {
  counts[key] = (counts[key] ?? 0) + amount;
};

const sumSuccessfulPayments = (payments: Array<{ amount: number; status: string }>) =>
  payments
    .filter((payment) => payment.status === "SUCCESS")
    .reduce((total, payment) => total + payment.amount, 0);

const getPlatformOverview = async (actor: AuthActor) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN) {
    throw new AppError("Only superadmin can view the platform dashboard", 403);
  }

  const [
    schools,
    totalUsers,
    platformSuperadmins,
    memberships,
    totalClasses,
    totalStudents,
    totalTeachers,
    payments,
    totalAttendance,
    resultSummary,
    totalNotices,
    totalCalendarEvents,
    totalLibraryBooks,
    totalMessages,
  ] = await Promise.all([
    prisma.school.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            memberships: true,
            classes: true,
            payments: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
    prisma.user.count(),
    prisma.user.count({
      where: {
        platformRole: PlatformRole.SUPERADMIN,
      },
    }),
    prisma.schoolMembership.findMany({
      select: {
        role: true,
        status: true,
      },
    }),
    prisma.class.count(),
    prisma.studentProfile.count(),
    prisma.teacherProfile.count(),
    prisma.payment.findMany({
      select: {
        amount: true,
        status: true,
      },
    }),
    prisma.attendance.count(),
    prisma.result.aggregate({
      _count: true,
      _avg: {
        score: true,
      },
    }),
    prisma.notice.count(),
    prisma.calendarEvent.count(),
    prisma.libraryBook.count(),
    prisma.message.count(),
  ]);

  const schoolsByStatus: CountByName = {};
  const membershipsByRole: CountByName = {};
  const membershipsByStatus: CountByName = {};
  const paymentsByStatus: CountByName = {};

  schools.forEach((school) => increment(schoolsByStatus, school.status));
  memberships.forEach((membership) => {
    increment(membershipsByRole, membership.role);
    increment(membershipsByStatus, membership.status);
  });
  payments.forEach((payment) => increment(paymentsByStatus, payment.status));

  return {
    scope: "PLATFORM",
    schools: {
      total: schools.length,
      byStatus: schoolsByStatus,
      recent: schools.slice(0, 5).map((school) => ({
        id: school.id,
        name: school.name,
        slug: school.slug,
        status: school.status,
        createdAt: school.createdAt,
        membersCount: school._count.memberships,
        classesCount: school._count.classes,
        paymentsCount: school._count.payments,
      })),
    },
    users: {
      total: totalUsers,
      platformSuperadmins,
      schoolMembers: memberships.length,
      byRole: membershipsByRole,
      membershipsByStatus,
    },
    academics: {
      classes: totalClasses,
      students: totalStudents,
      teachers: totalTeachers,
      attendanceRecords: totalAttendance,
      resultRecords: resultSummary._count,
      averageScore: Number((resultSummary._avg.score ?? 0).toFixed(2)),
    },
    operations: {
      payments: {
        total: payments.length,
        byStatus: paymentsByStatus,
        successfulRevenue: sumSuccessfulPayments(payments),
      },
      notices: totalNotices,
      calendarEvents: totalCalendarEvents,
      libraryBooks: totalLibraryBooks,
      messages: totalMessages,
    },
  };
};

const getSchoolOverview = async (actor: AuthActor, filters: SchoolDashboardFilters) => {
  const schoolId = resolveSchoolId(
    actor,
    filters.schoolId,
    "You do not have permission to view this school dashboard",
  );

  if (!schoolId) {
    throw new AppError("schoolId is required for the school dashboard", 400);
  }

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);

  const [
    school,
    memberships,
    classesCount,
    unassignedStudents,
    parentLinksCount,
    payments,
    todayAttendance,
    resultSummary,
    notices,
    upcomingEvents,
    librarySummary,
    messagesCount,
    recentPayments,
  ] = await Promise.all([
    prisma.school.findUnique({
      where: {
        id: schoolId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        city: true,
        state: true,
        country: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.schoolMembership.findMany({
      where: {
        schoolId,
      },
      select: {
        role: true,
        status: true,
      },
    }),
    prisma.class.count({
      where: {
        schoolId,
      },
    }),
    prisma.studentProfile.count({
      where: {
        classId: null,
        membership: {
          schoolId,
        },
      },
    }),
    prisma.parentStudent.count({
      where: {
        schoolId,
      },
    }),
    prisma.payment.findMany({
      where: {
        schoolId,
      },
      select: {
        amount: true,
        status: true,
      },
    }),
    prisma.attendance.findMany({
      where: {
        date: {
          gte: startOfToday,
          lt: endOfToday,
        },
        student: {
          membership: {
            schoolId,
          },
        },
      },
      select: {
        status: true,
      },
    }),
    prisma.result.aggregate({
      where: {
        class: {
          schoolId,
        },
      },
      _count: true,
      _avg: {
        score: true,
      },
    }),
    prisma.notice.findMany({
      where: {
        schoolId,
      },
      select: {
        id: true,
        title: true,
        audience: true,
        publishedAt: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
    }),
    prisma.calendarEvent.findMany({
      where: {
        schoolId,
        startAt: {
          gte: now,
        },
      },
      select: {
        id: true,
        title: true,
        startAt: true,
        endAt: true,
      },
      orderBy: {
        startAt: "asc",
      },
      take: 5,
    }),
    prisma.libraryBook.aggregate({
      where: {
        schoolId,
      },
      _count: true,
      _sum: {
        copiesTotal: true,
        copiesAvailable: true,
      },
    }),
    prisma.message.count({
      where: {
        schoolId,
      },
    }),
    prisma.payment.findMany({
      where: {
        schoolId,
      },
      select: {
        id: true,
        amount: true,
        status: true,
        reference: true,
        description: true,
        createdAt: true,
        student: {
          select: {
            admissionNumber: true,
            membership: {
              select: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
    }),
  ]);

  if (!school) {
    throw new AppError("School not found", 404);
  }

  const membershipsByRole: CountByName = {};
  const membershipsByStatus: CountByName = {};
  const paymentsByStatus: CountByName = {};
  const attendanceByStatus: CountByName = {};

  memberships.forEach((membership) => {
    increment(membershipsByRole, membership.role);
    increment(membershipsByStatus, membership.status);
  });
  payments.forEach((payment) => increment(paymentsByStatus, payment.status));
  todayAttendance.forEach((attendance) => increment(attendanceByStatus, attendance.status));

  return {
    scope: "SCHOOL",
    school,
    people: {
      totalMembers: memberships.length,
      byRole: membershipsByRole,
      membershipsByStatus,
      admins: membershipsByRole[SchoolRole.SCHOOL_ADMIN] ?? 0,
      teachers: membershipsByRole[SchoolRole.TEACHER] ?? 0,
      staff: membershipsByRole[SchoolRole.STAFF] ?? 0,
      students: membershipsByRole[SchoolRole.STUDENT] ?? 0,
      parents: membershipsByRole[SchoolRole.PARENT] ?? 0,
      parentLinks: parentLinksCount,
    },
    academics: {
      classes: classesCount,
      unassignedStudents,
      resultsRecorded: resultSummary._count,
      averageScore: Number((resultSummary._avg.score ?? 0).toFixed(2)),
      todayAttendance: {
        total: todayAttendance.length,
        byStatus: attendanceByStatus,
      },
    },
    operations: {
      payments: {
        total: payments.length,
        byStatus: paymentsByStatus,
        successfulRevenue: sumSuccessfulPayments(payments),
        recent: recentPayments.map((payment) => ({
          id: payment.id,
          amount: payment.amount,
          status: payment.status,
          reference: payment.reference,
          description: payment.description,
          createdAt: payment.createdAt,
          student: {
            admissionNumber: payment.student.admissionNumber,
            name: `${payment.student.membership.user.firstName} ${payment.student.membership.user.lastName}`,
          },
        })),
      },
      notices,
      upcomingEvents,
      library: {
        books: librarySummary._count,
        copiesTotal: librarySummary._sum.copiesTotal ?? 0,
        copiesAvailable: librarySummary._sum.copiesAvailable ?? 0,
      },
      messages: messagesCount,
    },
  };
};

export const dashboardService = {
  getPlatformOverview,
  getSchoolOverview,
};
