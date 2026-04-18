import { z } from "zod";

export const createLibraryBookSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1).optional(),
  isbn: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  copiesTotal: z.number().int().min(0).optional(),
  copiesAvailable: z.number().int().min(0).optional(),
  schoolId: z.string().cuid().optional(),
});

export const updateLibraryBookSchema = createLibraryBookSchema
  .omit({ schoolId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export const libraryValidation = {
  createLibraryBookSchema,
  updateLibraryBookSchema,
};
