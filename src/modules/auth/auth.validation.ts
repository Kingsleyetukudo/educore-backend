import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(32),
});

export const switchContextSchema = z.object({
  schoolId: z.string().cuid().nullable(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(8),
    newPassword: z.string().min(8),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from current password",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32),
  newPassword: z.string().min(8),
});

export const authValidation = {
  loginSchema,
  refreshTokenSchema,
  switchContextSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
