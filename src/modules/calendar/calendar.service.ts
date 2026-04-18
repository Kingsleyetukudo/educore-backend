import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { type AuthActor, resolveSchoolId, requireSchoolManager } from "../../utils/school-access";
import type { CreateCalendarEventInput } from "./calendar.types";

const serializeEvent = (event: Awaited<ReturnType<typeof prisma.calendarEvent.findMany>>[number]) => ({
  id: event.id,
  title: event.title,
  description: event.description,
  startAt: event.startAt,
  endAt: event.endAt,
  schoolId: event.schoolId,
  createdAt: event.createdAt,
  updatedAt: event.updatedAt,
});

const parseDate = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new AppError("Invalid date filter", 400);
  }

  return date;
};

const listEvents = async (
  actor: AuthActor,
  filters: { schoolId?: string; dateFrom?: string; dateTo?: string },
) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view calendar events");
  const dateFrom = parseDate(filters.dateFrom);
  const dateTo = parseDate(filters.dateTo);

  const events = await prisma.calendarEvent.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...((dateFrom || dateTo)
        ? {
            startAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    },
    orderBy: {
      startAt: "asc",
    },
  });

  return events.map(serializeEvent);
};

const createEvent = async (actor: AuthActor, payload: CreateCalendarEventInput) => {
  requireSchoolManager(actor);

  const schoolId = resolveSchoolId(actor, payload.schoolId);

  if (!schoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  const startAt = new Date(payload.startAt);
  const endAt = new Date(payload.endAt);

  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new AppError("Invalid event date", 400);
  }

  if (endAt < startAt) {
    throw new AppError("endAt cannot be before startAt", 400);
  }

  const event = await prisma.calendarEvent.create({
    data: {
      title: payload.title,
      description: payload.description,
      startAt,
      endAt,
      schoolId,
    },
  });

  return serializeEvent(event);
};

export const calendarService = {
  listEvents,
  createEvent,
};
