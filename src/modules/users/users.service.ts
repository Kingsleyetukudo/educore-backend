import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import {
  buildPaginatedResponse,
  getPagination,
} from "../../utils/pagination";
import { hashPassword } from "../../utils/hash";
import { auditService } from "../audit/audit.service";
import type {
  CreateSchoolUserInput,
  ListUsersFilters,
  UpdateMembershipStatusInput,
  UpdateUserActiveInput,
} from "./users.types";

type AuthActor = NonNullable<Request["authUser"]>;

const membershipInclude = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      createdAt: true,
      platformRole: true,
    },
  },
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
    },
  },
  studentProfile: true,
  teacherProfile: true,
} as const;

type MembershipRecord = Prisma.SchoolMembershipGetPayload<{
  include: typeof membershipInclude;
}>;

const serializeMembership = (membership: MembershipRecord) => ({
  membershipId: membership.id,
  role: membership.role,
  status: membership.status,
  employeeId: membership.employeeId,
  admissionNumber: membership.admissionNumber,
  school: membership.school,
  user: membership.user,
  studentProfile: membership.studentProfile,
  teacherProfile: membership.teacherProfile,
});

const listUsers = async (actor: AuthActor, filters: ListUsersFilters = {}) => {
  const targetSchoolId =
    actor.platformRole === PlatformRole.SUPERADMIN ? filters.schoolId : actor.schoolId ?? undefined;

  if (actor.platformRole !== PlatformRole.SUPERADMIN && actor.schoolRole !== SchoolRole.SCHOOL_ADMIN) {
    throw new AppError("You do not have permission to view users", 403);
  }

  const pagination = getPagination(filters);
  const where: Prisma.SchoolMembershipWhereInput = {
    ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
    ...(filters.role ? { role: filters.role } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search
      ? {
          user: {
            OR: [
              { email: { contains: filters.search, mode: "insensitive" } },
              { firstName: { contains: filters.search, mode: "insensitive" } },
              { lastName: { contains: filters.search, mode: "insensitive" } },
            ],
          },
        }
      : {}),
  };

  const [memberships, total] = await Promise.all([
    prisma.schoolMembership.findMany({
      where,
      include: membershipInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.schoolMembership.count({
      where,
    }),
  ]);

  return buildPaginatedResponse(
    memberships.map(serializeMembership),
    total,
    pagination.page,
    pagination.limit,
  );
};

const assertCanManageMembership = (actor: AuthActor, membership: MembershipRecord) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (actor.schoolRole !== SchoolRole.SCHOOL_ADMIN || actor.schoolId !== membership.school.id) {
    throw new AppError("You do not have permission to update this membership", 403);
  }

  if (membership.role === SchoolRole.SCHOOL_ADMIN) {
    throw new AppError("School admins cannot update school admin memberships", 403);
  }

  if (membership.user.id === actor.userId) {
    throw new AppError("You cannot update your own membership status", 400);
  }
};

const updateMembershipStatus = async (
  actor: AuthActor,
  membershipId: string,
  payload: UpdateMembershipStatusInput,
) => {
  const existingMembership = await prisma.schoolMembership.findUnique({
    where: {
      id: membershipId,
    },
    include: membershipInclude,
  });

  if (!existingMembership) {
    throw new AppError("Membership not found", 404);
  }

  assertCanManageMembership(actor, existingMembership);

  const membership = await prisma.schoolMembership.update({
    where: {
      id: membershipId,
    },
    data: {
      status: payload.status,
    },
    include: membershipInclude,
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "membership.status_updated",
    entity: "SchoolMembership",
    entityId: membership.id,
    schoolId: membership.school.id,
    metadata: {
      previousStatus: existingMembership.status,
      nextStatus: payload.status,
      role: membership.role,
      userId: membership.user.id,
    },
  });

  return serializeMembership(membership);
};

const createUser = async (actor: AuthActor, payload: CreateSchoolUserInput) => {
  const schoolAdminAllowedRoles: SchoolRole[] = [
    SchoolRole.TEACHER,
    SchoolRole.STAFF,
    SchoolRole.STUDENT,
  ];
  const superadminAllowedRoles: SchoolRole[] = [
    SchoolRole.SCHOOL_ADMIN,
    SchoolRole.TEACHER,
    SchoolRole.STAFF,
    SchoolRole.STUDENT,
    SchoolRole.PARENT,
  ];

  const targetSchoolId =
    actor.platformRole === PlatformRole.SUPERADMIN ? payload.schoolId : actor.schoolId ?? undefined;

  if (!targetSchoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    if (!superadminAllowedRoles.includes(payload.role)) {
      throw new AppError("This role cannot be created by superadmin", 403);
    }
  } else if (actor.schoolRole === SchoolRole.SCHOOL_ADMIN) {
    if (!schoolAdminAllowedRoles.includes(payload.role)) {
      throw new AppError("School admins can only add teachers, staff, and students", 403);
    }
  } else {
    throw new AppError("You do not have permission to create users", 403);
  }

  const school = await prisma.school.findUnique({
    where: {
      id: targetSchoolId,
    },
  });

  if (!school) {
    throw new AppError("School not found", 404);
  }

  const passwordHash = await hashPassword(payload.password);

  const membership = await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: {
        email: payload.email.toLowerCase(),
      },
      update: {
        firstName: payload.firstName,
        lastName: payload.lastName,
        phone: payload.phone,
        passwordHash,
        isActive: true,
      },
      create: {
        email: payload.email.toLowerCase(),
        firstName: payload.firstName,
        lastName: payload.lastName,
        phone: payload.phone,
        passwordHash,
        platformRole: PlatformRole.USER,
        isActive: true,
      },
    });

    const existingMembership = await tx.schoolMembership.findUnique({
      where: {
        schoolId_userId: {
          schoolId: targetSchoolId,
          userId: user.id,
        },
      },
    });

    if (existingMembership) {
      throw new AppError("User already belongs to this school", 409);
    }

    const createdMembership = await tx.schoolMembership.create({
      data: {
        schoolId: targetSchoolId,
        userId: user.id,
        role: payload.role,
        status: MembershipStatus.ACTIVE,
        employeeId: payload.employeeId,
        admissionNumber: payload.admissionNumber,
      },
    });

    if (payload.role === SchoolRole.STUDENT) {
      await tx.studentProfile.create({
        data: {
          membershipId: createdMembership.id,
          admissionNumber: payload.admissionNumber!,
        },
      });
    }

    if (payload.role === SchoolRole.TEACHER) {
      await tx.teacherProfile.create({
        data: {
          membershipId: createdMembership.id,
        },
      });
    }

    return tx.schoolMembership.findUniqueOrThrow({
      where: {
        id: createdMembership.id,
      },
      include: membershipInclude,
    });
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "membership.created",
    entity: "SchoolMembership",
    entityId: membership.id,
    schoolId: membership.school.id,
    metadata: {
      role: membership.role,
      userId: membership.user.id,
      email: membership.user.email,
    },
  });

  return serializeMembership(membership);
};

const updateUserActive = async (
  actor: AuthActor,
  userId: string,
  payload: UpdateUserActiveInput,
) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN) {
    throw new AppError("Only superadmin can activate or deactivate user accounts", 403);
  }

  if (actor.userId === userId && !payload.isActive) {
    throw new AppError("You cannot deactivate your own account", 400);
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!existingUser) {
    throw new AppError("User not found", 404);
  }

  const user = await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      isActive: payload.isActive,
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      createdAt: true,
      platformRole: true,
    },
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "user.active_updated",
    entity: "User",
    entityId: user.id,
    metadata: {
      previousIsActive: existingUser.isActive,
      nextIsActive: payload.isActive,
      email: user.email,
    },
  });

  return user;
};

export const usersService = {
  listUsers,
  createUser,
  updateMembershipStatus,
  updateUserActive,
};
