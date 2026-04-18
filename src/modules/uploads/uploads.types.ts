import type { UploadedFilePurpose } from "@prisma/client";

export type UploadFileInput = {
  schoolId?: string;
  purpose?: UploadedFilePurpose;
};

export type ListUploadedFilesFilters = {
  schoolId?: string;
  purpose?: UploadedFilePurpose;
  page?: number;
  limit?: number;
};
