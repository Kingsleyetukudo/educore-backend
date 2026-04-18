import { MembershipStatus, PlatformRole, SchoolRole } from "@prisma/client";
import { disconnectDB, prisma } from "../src/config/db";
import { env } from "../src/config/env";
import { hashPassword } from "../src/utils/hash";

const seed = async () => {
  const superadminPasswordHash = await hashPassword(env.SEED_SUPERADMIN_PASSWORD);
  const schoolAdminPasswordHash = await hashPassword(env.SEED_SCHOOL_ADMIN_PASSWORD);

  const superadmin = await prisma.user.upsert({
    where: {
      email: env.SEED_SUPERADMIN_EMAIL.toLowerCase(),
    },
    update: {
      firstName: env.SEED_SUPERADMIN_FIRST_NAME,
      lastName: env.SEED_SUPERADMIN_LAST_NAME,
      platformRole: PlatformRole.SUPERADMIN,
      isActive: true,
      passwordHash: superadminPasswordHash,
    },
    create: {
      email: env.SEED_SUPERADMIN_EMAIL.toLowerCase(),
      firstName: env.SEED_SUPERADMIN_FIRST_NAME,
      lastName: env.SEED_SUPERADMIN_LAST_NAME,
      platformRole: PlatformRole.SUPERADMIN,
      isActive: true,
      passwordHash: superadminPasswordHash,
    },
  });

  const school = await prisma.school.upsert({
    where: {
      slug: env.SEED_SCHOOL_SLUG,
    },
    update: {
      name: env.SEED_SCHOOL_NAME,
      email: env.SEED_SCHOOL_EMAIL.toLowerCase(),
      createdById: superadmin.id,
    },
    create: {
      name: env.SEED_SCHOOL_NAME,
      slug: env.SEED_SCHOOL_SLUG,
      email: env.SEED_SCHOOL_EMAIL.toLowerCase(),
      createdById: superadmin.id,
    },
  });

  const schoolAdmin = await prisma.user.upsert({
    where: {
      email: env.SEED_SCHOOL_EMAIL.toLowerCase(),
    },
    update: {
      firstName: env.SEED_SCHOOL_ADMIN_FIRST_NAME,
      lastName: env.SEED_SCHOOL_ADMIN_LAST_NAME,
      isActive: true,
      passwordHash: schoolAdminPasswordHash,
    },
    create: {
      email: env.SEED_SCHOOL_EMAIL.toLowerCase(),
      firstName: env.SEED_SCHOOL_ADMIN_FIRST_NAME,
      lastName: env.SEED_SCHOOL_ADMIN_LAST_NAME,
      platformRole: PlatformRole.USER,
      isActive: true,
      passwordHash: schoolAdminPasswordHash,
    },
  });

  await prisma.schoolMembership.upsert({
    where: {
      schoolId_userId: {
        schoolId: school.id,
        userId: schoolAdmin.id,
      },
    },
    update: {
      role: SchoolRole.SCHOOL_ADMIN,
      status: MembershipStatus.ACTIVE,
    },
    create: {
      schoolId: school.id,
      userId: schoolAdmin.id,
      role: SchoolRole.SCHOOL_ADMIN,
      status: MembershipStatus.ACTIVE,
    },
  });

  console.log("Seed completed successfully.");
  console.log(`SUPERADMIN: ${env.SEED_SUPERADMIN_EMAIL}`);
  console.log(`SCHOOL ADMIN: ${env.SEED_SCHOOL_EMAIL}`);
  console.log(`SCHOOL: ${env.SEED_SCHOOL_NAME} (${env.SEED_SCHOOL_SLUG})`);
};

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
