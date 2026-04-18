import { UploadedFilePurpose } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";

export const uploadFileBodySchema = z.object({
  schoolId: z.string().cuid().optional(),
  purpose: z.nativeEnum(UploadedFilePurpose).optional(),
});

export const listUploadedFilesQuerySchema = z.object({
  schoolId: z.string().cuid().optional(),
  purpose: z.nativeEnum(UploadedFilePurpose).optional(),
  ...paginationQuerySchema,
});

export const uploadsValidation = {
  listUploadedFilesQuerySchema,
  uploadFileBodySchema,
};
