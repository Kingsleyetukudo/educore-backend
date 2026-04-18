import type { MembershipStatus, SchoolRole } from "@prisma/client";

export interface CreateSchoolUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: SchoolRole;
  schoolId?: string;
  employeeId?: string;
  admissionNumber?: string;
}

export interface ListUsersFilters {
  schoolId?: string;
  role?: SchoolRole;
  status?: MembershipStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface UpdateMembershipStatusInput {
  status: MembershipStatus;
}

export interface UpdateUserActiveInput {
  isActive: boolean;
}
