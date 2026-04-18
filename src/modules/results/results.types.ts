import type { AcademicTerm, AssessmentType } from "@prisma/client";

export interface ListResultsFilters {
  classId?: string;
  studentId?: string;
  subject?: string;
  schoolId?: string;
  academicSession?: string;
  term?: AcademicTerm;
  assessmentType?: AssessmentType;
}

export interface ResultsSummaryFilters {
  classId?: string;
  subject?: string;
  schoolId?: string;
  academicSession?: string;
  term?: AcademicTerm;
  assessmentType?: AssessmentType;
}

export interface RecordResultsInput {
  classId: string;
  subject: string;
  academicSession: string;
  term: AcademicTerm;
  assessmentType: AssessmentType;
  records: Array<{
    studentId: string;
    score: number;
  }>;
}
