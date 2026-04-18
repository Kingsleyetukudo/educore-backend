import { MessageStatus, PlatformRole } from "@prisma/client";
import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { canManageSchool, type AuthActor, resolveSchoolId } from "../../utils/school-access";
import type { SendMessageInput } from "./messages.types";

const messageInclude = {
  sender: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
    },
  },
  recipient: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
    },
  },
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} as const;

type MessageRecord = Awaited<ReturnType<typeof prisma.message.findMany>>[number] & {
  sender?: { id: string; email: string; firstName: string; lastName: string };
  recipient?: { id: string; email: string; firstName: string; lastName: string } | null;
  school?: { id: string; name: string; slug: string };
};

const serializeMessage = (message: MessageRecord) => ({
  id: message.id,
  subject: message.subject,
  body: message.body,
  status: message.status,
  readAt: message.readAt,
  createdAt: message.createdAt,
  updatedAt: message.updatedAt,
  school: message.school,
  sender: message.sender,
  recipient: message.recipient,
});

const listMessages = async (
  actor: AuthActor,
  filters: { schoolId?: string; box?: "inbox" | "sent" | "all" },
) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view messages");
  const box = filters.box ?? "inbox";
  const canViewAll = canManageSchool(actor) || actor.platformRole === PlatformRole.SUPERADMIN;

  const messages = await prisma.message.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...(!canViewAll || box !== "all"
        ? box === "sent"
          ? { senderId: actor.userId }
          : { OR: [{ recipientId: actor.userId }, { recipientId: null }] }
        : {}),
    },
    include: messageInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  return messages.map(serializeMessage);
};

const sendMessage = async (actor: AuthActor, payload: SendMessageInput) => {
  const schoolId = resolveSchoolId(actor, payload.schoolId, "You do not have permission to send messages");

  if (!schoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  if (payload.recipientId) {
    const recipientMembership = await prisma.schoolMembership.findUnique({
      where: {
        schoolId_userId: {
          schoolId,
          userId: payload.recipientId,
        },
      },
    });

    if (!recipientMembership) {
      throw new AppError("Recipient does not belong to this school", 400);
    }
  }

  const message = await prisma.message.create({
    data: {
      schoolId,
      senderId: actor.userId,
      recipientId: payload.recipientId,
      subject: payload.subject,
      body: payload.body,
    },
    include: messageInclude,
  });

  return serializeMessage(message);
};

const markAsRead = async (actor: AuthActor, messageId: string) => {
  const message = await prisma.message.findUnique({
    where: {
      id: messageId,
    },
    include: messageInclude,
  });

  if (!message) {
    throw new AppError("Message not found", 404);
  }

  resolveSchoolId(actor, message.schoolId, "You do not have permission to update this message");

  if (
    message.recipientId &&
    message.recipientId !== actor.userId &&
    actor.platformRole !== PlatformRole.SUPERADMIN &&
    !canManageSchool(actor)
  ) {
    throw new AppError("You can only mark your own messages as read", 403);
  }

  const updatedMessage = await prisma.message.update({
    where: {
      id: message.id,
    },
    data: {
      status: MessageStatus.READ,
      readAt: new Date(),
    },
    include: messageInclude,
  });

  return serializeMessage(updatedMessage);
};

export const messagesService = {
  listMessages,
  sendMessage,
  markAsRead,
};
