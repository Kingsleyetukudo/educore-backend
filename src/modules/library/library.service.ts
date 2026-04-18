import { prisma } from "../../config/db";
import { AppError } from "../../middlewares/error.middleware";
import { type AuthActor, resolveSchoolId, requireSchoolManager } from "../../utils/school-access";
import type { CreateLibraryBookInput, UpdateLibraryBookInput } from "./library.types";

const serializeBook = (book: Awaited<ReturnType<typeof prisma.libraryBook.findMany>>[number]) => ({
  id: book.id,
  title: book.title,
  author: book.author,
  isbn: book.isbn,
  category: book.category,
  copiesTotal: book.copiesTotal,
  copiesAvailable: book.copiesAvailable,
  schoolId: book.schoolId,
  createdAt: book.createdAt,
  updatedAt: book.updatedAt,
});

const listBooks = async (
  actor: AuthActor,
  filters: { schoolId?: string; search?: string; category?: string },
) => {
  const schoolId = resolveSchoolId(actor, filters.schoolId, "You do not have permission to view library books");

  const books = await prisma.libraryBook.findMany({
    where: {
      ...(schoolId ? { schoolId } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: "insensitive" } },
              { author: { contains: filters.search, mode: "insensitive" } },
              { isbn: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: {
      title: "asc",
    },
  });

  return books.map(serializeBook);
};

const createBook = async (actor: AuthActor, payload: CreateLibraryBookInput) => {
  requireSchoolManager(actor);

  const schoolId = resolveSchoolId(actor, payload.schoolId);

  if (!schoolId) {
    throw new AppError("schoolId is required for this operation", 400);
  }

  const copiesTotal = payload.copiesTotal ?? 1;
  const copiesAvailable = payload.copiesAvailable ?? copiesTotal;

  if (copiesAvailable > copiesTotal) {
    throw new AppError("copiesAvailable cannot exceed copiesTotal", 400);
  }

  const book = await prisma.libraryBook.create({
    data: {
      title: payload.title,
      author: payload.author,
      isbn: payload.isbn,
      category: payload.category,
      copiesTotal,
      copiesAvailable,
      schoolId,
    },
  });

  return serializeBook(book);
};

const updateBook = async (actor: AuthActor, bookId: string, payload: UpdateLibraryBookInput) => {
  requireSchoolManager(actor);

  const existingBook = await prisma.libraryBook.findUnique({
    where: {
      id: bookId,
    },
  });

  if (!existingBook) {
    throw new AppError("Library book not found", 404);
  }

  resolveSchoolId(actor, existingBook.schoolId);

  const copiesTotal = payload.copiesTotal ?? existingBook.copiesTotal;
  const copiesAvailable = payload.copiesAvailable ?? existingBook.copiesAvailable;

  if (copiesAvailable > copiesTotal) {
    throw new AppError("copiesAvailable cannot exceed copiesTotal", 400);
  }

  const book = await prisma.libraryBook.update({
    where: {
      id: existingBook.id,
    },
    data: payload,
  });

  return serializeBook(book);
};

export const libraryService = {
  listBooks,
  createBook,
  updateBook,
};
