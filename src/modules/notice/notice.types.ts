import type { NoticeAudience } from "@prisma/client";

export interface CreateNoticeInput {
  title: string;
  body: string;
  audience: NoticeAudience;
  schoolId?: string;
  publishedAt?: string;
  expiresAt?: string;
}
