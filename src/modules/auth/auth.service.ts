import { MembershipStatus, PlatformRole, Prisma, SchoolStatus } from "@prisma/client";
import { prisma } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import { emailService } from "../../services/email.service";
import { sessionSecurityService } from "../../services/session-security.service";
import { auditService } from "../audit/audit.service";
import { comparePassword, hashPassword } from "../../utils/hash";
import { signAccessToken } from "../../utils/jwt";
import { generateOpaqueToken, hashToken } from "../../utils/token";
import type {
  AuthContext,
  AuthProfileResponse,
  AuthSessionResponse,
  AuthUserProfile,
  ChangePasswordInput,
  ForgotPasswordInput,
  ForgotPasswordResponse,
  LoginInput,
  ResetPasswordInput,
} from "./auth.types";

const authUserInclude = {
  memberships: {
    include: {
      school: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc" as const,
    },
  },
} as const;

type AuthUserRecord = Prisma.UserGetPayload<{
  include: typeof authUserInclude;
}>;

const serializeUser = (user: NonNullable<AuthUserRecord>): AuthUserProfile => {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    platformRole: user.platformRole,
    memberships: user.memberships.map((membership) => ({
      id: membership.id,
      role: membership.role,
      status: membership.status,
      school: membership.school,
    })),
  };
};

const resolveActiveContext = (
  user: NonNullable<AuthUserRecord>,
  schoolId?: string | null,
): AuthContext => {
  if (schoolId === null && user.platformRole === PlatformRole.SUPERADMIN) {
    return {
      schoolId: null,
      schoolRole: null,
    };
  }

  const activeMembership =
    user.memberships.find(
      (membership) =>
        membership.status === MembershipStatus.ACTIVE &&
        membership.school.status === SchoolStatus.ACTIVE &&
        (schoolId ? membership.schoolId === schoolId : true),
    ) ?? null;

  return {
    schoolId: activeMembership?.schoolId ?? null,
    schoolRole: activeMembership?.role ?? null,
  };
};

const createRefreshToken = async (userId: string, schoolId: string | null): Promise<string> => {
  const refreshToken = generateOpaqueToken();

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashToken(refreshToken),
      userId,
      schoolId,
      expiresAt: new Date(
        Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
      ),
    },
  });

  return refreshToken;
};

const buildSessionResponse = async (
  user: NonNullable<AuthUserRecord>,
  schoolId?: string | null,
): Promise<AuthSessionResponse> => {
  const activeContext = resolveActiveContext(user, schoolId);
  const sessionVersion = await sessionSecurityService.getSessionVersion(user.id);

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    platformRole: user.platformRole,
    schoolId: activeContext.schoolId,
    schoolRole: activeContext.schoolRole,
    sessionVersion,
  });

  const refreshToken = await createRefreshToken(user.id, activeContext.schoolId);

  return {
    accessToken,
    refreshToken,
    user: serializeUser(user),
    activeContext,
  };
};

const buildProfileResponse = (
  user: NonNullable<AuthUserRecord>,
  schoolId?: string | null,
): AuthProfileResponse => {
  return {
    user: serializeUser(user),
    activeContext: resolveActiveContext(user, schoolId),
  };
};

const login = async (payload: LoginInput): Promise<AuthSessionResponse> => {
  const user = await prisma.user.findUnique({
    where: {
      email: payload.email.toLowerCase(),
    },
    include: authUserInclude,
  });

  if (!user?.passwordHash) {
    throw new AppError("Invalid email or password", 401);
  }

  const isPasswordValid = await comparePassword(payload.password, user.passwordHash);

  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isActive) {
    throw new AppError("This account has been deactivated", 403);
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      lastLoginAt: new Date(),
    },
  });

  return buildSessionResponse({
    ...user,
    lastLoginAt: new Date(),
  });
};

const getCurrentUser = async (
  userId: string,
  schoolId?: string | null,
): Promise<AuthProfileResponse> => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: authUserInclude,
  });

  if (!user) {
    throw new AppError("Authenticated user not found", 404);
  }

  return buildProfileResponse(user, schoolId);
};

const refreshSession = async (refreshToken: string): Promise<AuthSessionResponse> => {
  const tokenRecord = await prisma.refreshToken.findUnique({
    where: {
      tokenHash: hashToken(refreshToken),
    },
    include: {
      user: {
        include: authUserInclude,
      },
    },
  });

  if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt < new Date()) {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  await prisma.refreshToken.update({
    where: {
      id: tokenRecord.id,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return buildSessionResponse(tokenRecord.user, tokenRecord.schoolId);
};

const logout = async (refreshToken: string): Promise<void> => {
  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashToken(refreshToken),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
};

const switchContext = async (
  userId: string,
  schoolId: string | null,
): Promise<AuthSessionResponse> => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: authUserInclude,
  });

  if (!user) {
    throw new AppError("Authenticated user not found", 404);
  }

  if (schoolId === null) {
    if (user.platformRole !== PlatformRole.SUPERADMIN) {
      throw new AppError("Only superadmin can switch to platform context", 403);
    }

    return buildSessionResponse(user, null);
  }

  const membership = user.memberships.find(
    (item) =>
      item.schoolId === schoolId &&
      item.status === MembershipStatus.ACTIVE &&
      item.school.status === SchoolStatus.ACTIVE,
  );

  if (!membership) {
    throw new AppError("You do not belong to the selected school context", 403);
  }

  return buildSessionResponse(user, schoolId);
};

const changePassword = async (
  userId: string,
  payload: ChangePasswordInput,
): Promise<void> => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user?.passwordHash) {
    throw new AppError("Authenticated user not found", 404);
  }

  const isPasswordValid = await comparePassword(payload.currentPassword, user.passwordHash);

  if (!isPasswordValid) {
    throw new AppError("Current password is incorrect", 400);
  }

  const passwordHash = await hashPassword(payload.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash,
      },
    }),
    prisma.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    }),
  ]);
  await sessionSecurityService.bumpSessionVersion(user.id);

  await auditService.createAuditLog({
    action: "auth.password_changed",
    entity: "User",
    entityId: user.id,
    actorId: user.id,
    metadata: {
      email: user.email,
    },
  });
};

const buildPasswordResetUrl = (token: string) => {
  if (!env.FRONTEND_URL) {
    return undefined;
  }

  const resetUrl = new URL("/reset-password", env.FRONTEND_URL);
  resetUrl.searchParams.set("token", token);

  return resetUrl.toString();
};

const forgotPassword = async (
  payload: ForgotPasswordInput,
): Promise<ForgotPasswordResponse> => {
  const user = await prisma.user.findUnique({
    where: {
      email: payload.email.toLowerCase(),
    },
  });

  if (!user?.passwordHash || !user.isActive) {
    return {};
  }

  const resetToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      tokenHash: hashToken(resetToken),
      userId: user.id,
      expiresAt,
    },
  });

  await emailService.sendPasswordResetEmail({
    email: user.email,
    firstName: user.firstName,
    resetToken,
    resetUrl: buildPasswordResetUrl(resetToken),
  });

  await auditService.createAuditLog({
    action: "auth.password_reset_requested",
    entity: "User",
    entityId: user.id,
    actorId: user.id,
    metadata: {
      email: user.email,
      expiresAt: expiresAt.toISOString(),
    },
  });

  return env.PASSWORD_RESET_RETURN_TOKEN ? { resetToken } : {};
};

const resetPassword = async (payload: ResetPasswordInput): Promise<void> => {
  const tokenHash = hashToken(payload.token);
  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: true,
    },
  });

  if (
    !tokenRecord ||
    tokenRecord.usedAt ||
    tokenRecord.expiresAt < new Date() ||
    !tokenRecord.user.isActive
  ) {
    throw new AppError("Invalid or expired password reset token", 400);
  }

  const passwordHash = await hashPassword(payload.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: tokenRecord.userId,
      },
      data: {
        passwordHash,
      },
    }),
    prisma.passwordResetToken.update({
      where: {
        id: tokenRecord.id,
      },
      data: {
        usedAt: new Date(),
      },
    }),
    prisma.refreshToken.updateMany({
      where: {
        userId: tokenRecord.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    }),
  ]);
  await sessionSecurityService.bumpSessionVersion(tokenRecord.userId);

  await auditService.createAuditLog({
    action: "auth.password_reset_completed",
    entity: "User",
    entityId: tokenRecord.userId,
    actorId: tokenRecord.userId,
    metadata: {
      email: tokenRecord.user.email,
    },
  });
};

export const authService = {
  login,
  getCurrentUser,
  refreshSession,
  logout,
  switchContext,
  changePassword,
  forgotPassword,
  resetPassword,
};
