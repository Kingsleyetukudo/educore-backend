import { PlatformRole, Prisma, SchoolRole, UploadedFilePurpose } from "@prisma/client";
import { prisma } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import { auditService } from "../audit/audit.service";
import { buildPaginatedResponse, getPagination } from "../../utils/pagination";
import { type AuthActor, requireSchoolManager, resolveSchoolId } from "../../utils/school-access";
import type { ListUploadedFilesFilters, UploadFileInput } from "./uploads.types";

const uploadedFileInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  uploadedBy: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
    },
  },
} as const;

type UploadedFileRecord = Prisma.UploadedFileGetPayload<{
  include: typeof uploadedFileInclude;
}>;

const serializeFile = (file: UploadedFileRecord) => ({
  id: file.id,
  purpose: file.purpose,
  originalName: file.originalName,
  filename: file.filename,
  mimeType: file.mimeType,
  size: file.size,
  url: file.url,
  createdAt: file.createdAt,
  school: file.school,
  uploadedBy: file.uploadedBy,
});

const canViewFiles = (actor: AuthActor) =>
  actor.platformRole === PlatformRole.SUPERADMIN ||
  actor.schoolRole === SchoolRole.SCHOOL_ADMIN ||
  actor.schoolRole === SchoolRole.STAFF;

const uploadFile = async (
  actor: AuthActor,
  file: Express.Multer.File | undefined,
  payload: UploadFileInput,
) => {
  requireSchoolManager(actor);

  if (!file) {
    throw new AppError("File is required", 400);
  }

  const schoolId = resolveSchoolId(actor, payload.schoolId);
  const uploadedFile = await prisma.uploadedFile.create({
    data: {
      schoolId,
      uploadedById: actor.userId,
      purpose: payload.purpose ?? UploadedFilePurpose.OTHER,
      originalName: file.originalname,
      filename: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      path: file.path,
      url: `/${env.UPLOAD_DIR.replace(/\\/g, "/")}/${file.filename}`,
    },
    include: uploadedFileInclude,
  });

  await auditService.createAuditLog({
    ...auditService.auditActor(actor),
    action: "file.uploaded",
    entity: "UploadedFile",
    entityId: uploadedFile.id,
    schoolId: uploadedFile.schoolId,
    metadata: {
      purpose: uploadedFile.purpose,
      originalName: uploadedFile.originalName,
      size: uploadedFile.size,
    },
  });

  return serializeFile(uploadedFile);
};

const listFiles = async (actor: AuthActor, filters: ListUploadedFilesFilters) => {
  if (!canViewFiles(actor)) {
    throw new AppError("You do not have permission to view uploaded files", 403);
  }

  const schoolId = resolveSchoolId(
    actor,
    filters.schoolId,
    "You can only view uploaded files for your active school",
  );
  const pagination = getPagination(filters);
  const where: Prisma.UploadedFileWhereInput = {
    ...(schoolId ? { schoolId } : {}),
    ...(filters.purpose ? { purpose: filters.purpose } : {}),
  };

  const [files, total] = await Promise.all([
    prisma.uploadedFile.findMany({
      where,
      include: uploadedFileInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.uploadedFile.count({ where }),
  ]);

  return buildPaginatedResponse(files.map(serializeFile), total, pagination.page, pagination.limit);
};

const getFileById = async (actor: AuthActor, fileId: string) => {
  const file = await prisma.uploadedFile.findUnique({
    where: {
      id: fileId,
    },
    include: uploadedFileInclude,
  });

  if (!file) {
    throw new AppError("File not found", 404);
  }

  if (
    actor.platformRole !== PlatformRole.SUPERADMIN &&
    (!actor.schoolId || file.schoolId !== actor.schoolId)
  ) {
    throw new AppError("You do not have permission to view this file", 403);
  }

  return serializeFile(file);
};

export const uploadsService = {
  getFileById,
  listFiles,
  uploadFile,
};
