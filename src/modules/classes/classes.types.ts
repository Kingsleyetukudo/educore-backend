export interface CreateClassInput {
  name: string;
  schoolId?: string;
}

export interface AssignClassTeacherInput {
  teacherId: string | null;
}

export interface ManageClassStudentsInput {
  studentIds: string[];
}
