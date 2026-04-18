import nodemailer from "nodemailer";
import { env } from "../config/env";

type PasswordResetEmailInput = {
  email: string;
  firstName: string;
  resetToken: string;
  resetUrl?: string;
};

const isSmtpConfigured = () => Boolean(env.SMTP_HOST);

const createTransporter = () => {
  if (!env.SMTP_HOST) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });
};

const sendPasswordResetEmail = async (payload: PasswordResetEmailInput) => {
  const resetTarget = payload.resetUrl ?? `Use this reset token: ${payload.resetToken}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log("Password reset requested.");
    console.log(`Email: ${payload.email}`);
    console.log(`Reset token: ${payload.resetToken}`);

    if (payload.resetUrl) {
      console.log(`Reset URL: ${payload.resetUrl}`);
    }

    return;
  }

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: payload.email,
    subject: "Reset your Educore password",
    text: `Hi ${payload.firstName},\n\nReset your Educore password here:\n${resetTarget}\n\nIf you did not request this, you can ignore this email.`,
    html: `
      <p>Hi ${payload.firstName},</p>
      <p>Reset your Educore password using the link below:</p>
      <p><a href="${resetTarget}">${resetTarget}</a></p>
      <p>If you did not request this, you can ignore this email.</p>
    `,
  });
};

export const emailService = {
  isSmtpConfigured,
  sendPasswordResetEmail,
};
