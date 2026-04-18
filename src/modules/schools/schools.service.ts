import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { auditService } from "../audit/audit.service";
import { hashPassword } from "../../utils/hash";
import type { CreateSchoolInput, UpdateSchoolStatusInput } from "./schools.types";

type AuthActor = NonNullable<Request["authUser"]>;

const schoolDetailInclude = {
  memberships: {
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
    orderBy: {
      createdAt: "asc" as const,
    },
  },
  _count: {
    select: {
      memberships: true,
    },
  },
} as const;

type SchoolRecord = Prisma.SchoolGetPayload<{
  include: typeof schoolDetailInclude;
}>;

const serializeSchool = (school: SchoolRecord) => ({
  id: school.id,
  name: school.name,
  slug: school.slug,
  email: school.email,
  phone: school.phone,
  city: school.city,
  state: school.state,
  country: school.country,
  status: school.status,
  createdAt: school.createdAt,
  updatedAt: school.updatedAt,
  membersCount: school._count.memberships,
  admins: school.memberships
    .filter((membership) => membership.role === SchoolRole.SCHOOL_ADMIN)
    .map((membership) => ({
      membershipId: membership.id,
      role: membership.role,
      status: membership.status,
      user: membership.user,
    })),
});

const assertSchoolAccess = (actor: AuthActor, schoolId: string) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    return;
  }

  if (actor.schoolRole === SchoolRole.SCHOOL_ADMIN && actor.schoolId === schoolId) {
    return;
  }

  throw new AppError("You do not have permission to access this school", 403);
};

const listSchools = async (actor: AuthActor) => {
  if (actor.platformRole === PlatformRole.SUPERADMIN) {
    const schools = await prisma.school.findMany({
      include: schoolDetailInclude,
      orderBy: {
        createdAt: "desc",
      },
    });

    return schools.map(serializeSchool);
  }

  if (actor.schoolRole === SchoolRole.SCHOOL_ADMIN && actor.schoolId) {
    const school = await prisma.school.findUnique({
      where: {
        id: actor.schoolId,
      },
      include: schoolDetailInclude,
    });

    if (!school) {
      throw new AppError("School not found", 404);
    }

    return [serializeSchool(school)];
  }

  throw new AppError("You do not have permission to view schools", 403);
};

const getSchoolById = async (actor: AuthActor, schoolId: string) => {
  assertSchoolAccess(actor, schoolId);

  const school = await prisma.school.findUnique({
    where: {
      id: schoolId,
    },
    include: schoolDetailInclude,
  });

  if (!school) {
    throw new AppError("School not found", 404);
  }

  return serializeSchool(school);
};

const getMySchool = async (actor: AuthActor) => {
  if (!actor.schoolId) {
    throw new AppError("No active school context selected", 400);
  }

  return getSchoolById(actor, actor.schoolId);
};

const createSchool = async (actor: AuthActor, payload: CreateSchoolInput) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN) {
    throw new AppError("Only superadmin can create schools", 403);
  }

  const schoolAdminPasswordHash = await hashPassword(payload.schoolAdmin.password);

  const school = await prisma.$transaction(async (tx) => {
    const adminUser = await tx.user.upsert({
      where: {
        email: payload.schoolAdmin.email.toLowerCase(),
      },
      update: {
        firstName: payload.schoolAdmin.firstName,
        lastName: payload.schoolAdmin.lastName,
        phone: payload.schoolAdmin.phone,
        passwordHash: schoolAdminPasswordHash,
        isActive: true,
      },
      create: {
        email: payload.schoolAdmin.email.toLowerCase(),
        firstName: payload.schoolAdmin.firstName,
        lastName: payload.schoolAdmin.lastName,
        phone: payload.schoolAdmin.phone,
        passwordHash: schoolAdminPasswordHash,
        platformRole: PlatformRole.USER,
        isActive: true,
      },
    });

    const createdSchool = await tx.school.create({
      data: {
        name: payload.name,
        slug: payload.slug,
        email: payload.email.toLowerCase(),
        phone: payload.phone,
        city: payload.city,
        state: payload.state,
        country: payload.country,
        createdById: actor.userId,
      },
      include: schoolDetailInclude,
    });

    await tx.schoolMembership.create({
      data: {
        schoolId: createdSchool.id,
        userId: adminUser.id,
        role: SchoolRole.SCHOOL_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });

    return tx.school.findUniqueOrThrow({
      where: {
        id: createdSchool.id,
      },
      include: schoolDetailInclude,
    });
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "school.created",
    entity: "School",
    entityId: school.id,
    schoolId: school.id,
    metadata: {
      slug: school.slug,
      adminEmail: payload.schoolAdmin.email.toLowerCase(),
    },
  });

  return serializeSchool(school);
};

const updateSchoolStatus = async (
  actor: AuthActor,
  schoolId: string,
  payload: UpdateSchoolStatusInput,
) => {
  if (actor.platformRole !== PlatformRole.SUPERADMIN) {
    throw new AppError("Only superadmin can update school status", 403);
  }

  const existingSchool = await prisma.school.findUnique({
    where: {
      id: schoolId,
    },
  });

  if (!existingSchool) {
    throw new AppError("School not found", 404);
  }

  const school = await prisma.school.update({
    where: {
      id: schoolId,
    },
    data: {
      status: payload.status,
    },
    include: schoolDetailInclude,
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "school.status_updated",
    entity: "School",
    entityId: school.id,
    schoolId: school.id,
    metadata: {
      previousStatus: existingSchool.status,
      nextStatus: payload.status,
    },
  });

  return serializeSchool(school);
};

export const schoolsService = {
  listSchools,
  getSchoolById,
  getMySchool,
  createSchool,
  updateSchoolStatus,
};
