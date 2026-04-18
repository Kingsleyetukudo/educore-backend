import type { AttendanceStatus } from "@prisma/client";

export interface ListAttendanceFilters {
  classId?: string;
  studentId?: string;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  schoolId?: string;
}

export interface AttendanceSummaryFilters {
  classId?: string;
  dateFrom?: string;
  dateTo?: string;
  schoolId?: string;
}

export interface MarkAttendanceInput {
  classId: string;
  date: string;
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
  }>;
}
