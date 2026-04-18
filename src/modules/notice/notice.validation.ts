import { NoticeAudience } from "@prisma/client";
import { z } from "zod";

export const createNoticeSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  audience: z.nativeEnum(NoticeAudience),
  schoolId: z.string().cuid().optional(),
  publishedAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
});

export const noticeValidation = {
  createNoticeSchema,
};
