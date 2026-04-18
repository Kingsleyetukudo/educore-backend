-- CreateEnum
CREATE TYPE "AcademicTerm" AS ENUM ('FIRST', 'SECOND', 'THIRD');

-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('ASSIGNMENT', 'TEST', 'EXAM', 'PROJECT', 'QUIZ', 'OTHER');

-- AlterTable
ALTER TABLE "Result"
ADD COLUMN "academicSession" TEXT NOT NULL DEFAULT 'CURRENT',
ADD COLUMN "assessmentType" "AssessmentType" NOT NULL DEFAULT 'EXAM',
ADD COLUMN "term" "AcademicTerm" NOT NULL DEFAULT 'FIRST';

-- CreateIndex
CREATE INDEX "Attendance_date_idx" ON "Attendance"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_studentId_date_key" ON "Attendance"("studentId", "date");

-- CreateIndex
CREATE INDEX "Result_classId_subject_academicSession_term_idx"
ON "Result"("classId", "subject", "academicSession", "term");

-- CreateIndex
CREATE UNIQUE INDEX "Result_studentId_classId_subject_academicSession_term_asses_key"
ON "Result"("studentId", "classId", "subject", "academicSession", "term", "assessmentType");
