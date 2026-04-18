import type { MembershipStatus, PlatformRole, SchoolRole, SchoolStatus } from "@prisma/client";

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthMembership {
  id: string;
  role: SchoolRole;
  status: MembershipStatus;
  school: {
    id: string;
    name: string;
    slug: string;
    status: SchoolStatus;
  };
}

export interface AuthUserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  platformRole: PlatformRole;
  memberships: AuthMembership[];
}

export interface AuthContext {
  schoolId: string | null;
  schoolRole: SchoolRole | null;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUserProfile;
  activeContext: AuthContext;
}

export interface AuthProfileResponse {
  user: AuthUserProfile;
  activeContext: AuthContext;
}

export interface RefreshTokenInput {
  refreshToken: string;
}

export interface SwitchContextInput {
  schoolId: string | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ForgotPasswordResponse {
  resetToken?: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}
