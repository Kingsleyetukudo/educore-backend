import { z } from "zod";

export const sendMessageSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  schoolId: z.string().cuid().optional(),
  recipientId: z.string().cuid().optional(),
});

export const messagesValidation = {
  sendMessageSchema,
};
