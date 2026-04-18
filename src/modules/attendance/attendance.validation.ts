import { AttendanceStatus } from "@prisma/client";
import { z } from "zod";

const optionalCuid = z.string().cuid().optional();
const optionalDateTime = z.string().datetime().optional();

export const listAttendanceQuerySchema = z.object({
  classId: optionalCuid,
  studentId: optionalCuid,
  schoolId: optionalCuid,
  date: optionalDateTime,
  dateFrom: optionalDateTime,
  dateTo: optionalDateTime,
});

export const attendanceSummaryQuerySchema = z.object({
  classId: optionalCuid,
  schoolId: optionalCuid,
  dateFrom: optionalDateTime,
  dateTo: optionalDateTime,
});

export const markAttendanceSchema = z.object({
  classId: z.string().cuid(),
  date: z.string().datetime(),
  records: z
    .array(
      z.object({
        studentId: z.string().cuid(),
        status: z.nativeEnum(AttendanceStatus),
      }),
    )
    .min(1),
});

export const attendanceValidation = {
  listAttendanceQuerySchema,
  attendanceSummaryQuerySchema,
  markAttendanceSchema,
};
