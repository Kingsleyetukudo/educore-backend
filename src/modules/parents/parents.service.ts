import { MembershipStatus, PlatformRole, Prisma, SchoolRole } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { hashPassword } from "../../utils/hash";
import { type AuthActor, resolveSchoolId, requireSchoolManager } from "../../utils/school-access";
import type { CreateParentLinkInput } from "./parents.types";

const parentLinkInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  parentMembership: {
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
  student: {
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
            },
          },
        },
      },
    },
  },
} as const;

type ParentLinkRecord = Prisma.ParentStudentGetPayload<{
  include: typeof parentLinkInclude;
}>;

const serializeParentLink = (link: ParentLinkRecord) => ({
  id: link.id,
  relationship: link.relationship,
  createdAt: link.createdAt,
  school: link.school,
  parent: {
    membershipId: link.parentMembership.id,
    status: link.parentMembership.status,
    user: link.parentMembership.user,
  },
  student: {
    id: link.student.id,
    admissionNumber: link.student.admissionNumber,
    user: link.student.membership.user,
  },
});

const listParents = async (actor: AuthActor, filters: { schoolId?: string; studentId?: string }) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view parents");

  const links = await prisma.parentStudent.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(actor.schoolRole === SchoolRole.PARENT && actor.platformRole !== PlatformRole.SUPERADMIN
        ? {
            parentMembership: {
              userId: actor.userId,
            },
          }
        : {}),
    },
    include: parentLinkInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return links.map(serializeParentLink);
};

const createParentLink = async (actor: AuthActor, payload: CreateParentLinkInput) => {
  requireSchoolManager(actor);

  const student = await prisma.studentProfile.findUnique({
    where: {
      id: payload.studentId,
    },
    include: {
      membership: true,
    },
  });

  if (!student) {
    throw new AppError("Student not found", 404);
  }

  const schoolId = resolveSchoolId(actor, student.membership.schoolId);

  if (!schoolId || schoolId !== student.membership.schoolId) {
    throw new AppError("You can only link parents to students in your school", 403);
  }

  const passwordHash = await hashPassword(payload.password);

  const link = await prisma.$transaction(async (tx) => {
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

    const membership = await tx.schoolMembership.upsert({
      where: {
        schoolId_userId: {
          schoolId,
          userId: user.id,
        },
      },
      update: {
        role: SchoolRole.PARENT,
        status: MembershipStatus.ACTIVE,
      },
      create: {
        schoolId,
        userId: user.id,
        role: SchoolRole.PARENT,
        status: MembershipStatus.ACTIVE,
      },
    });

    return tx.parentStudent.upsert({
      where: {
        parentMembershipId_studentId: {
          parentMembershipId: membership.id,
          studentId: student.id,
        },
      },
      update: {
        relationship: payload.relationship,
      },
      create: {
        schoolId,
        parentMembershipId: membership.id,
        studentId: student.id,
        relationship: payload.relationship,
      },
      include: parentLinkInclude,
    });
  });

  return serializeParentLink(link);
};

export const parentsService = {
  listParents,
  createParentLink,
};
