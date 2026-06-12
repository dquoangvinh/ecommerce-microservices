import { render } from "@react-email/components";
import * as React from "react";
import { resend, defaultFrom, isEmailEnabled } from "./resend";
import {
  VerificationEmail,
  PasswordResetEmail,
  AccountLockedEmail,
} from "@/emails";

// Base URL for email links
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// Email types
export type EmailType = "verification" | "password-reset" | "account-locked";

// Response type
export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Send email verification email
 */
export async function sendVerificationEmail(
  to: string,
  username: string,
  token: string
): Promise<SendEmailResult> {
  if (!isEmailEnabled()) {
    console.log(`[DEV] Would send verification email to ${to}`);
    console.log(`[DEV] Verification URL: ${appUrl}/verify-email?token=${token}`);
    return { success: true, messageId: "dev-mode" };
  }

  const verificationUrl = `${appUrl}/verify-email?token=${token}`;

  const emailHtml = await render(
    React.createElement(VerificationEmail, {
      username,
      verificationUrl,
      expiresInHours: 24,
    })
  );

  try {
    const result = await resend!.emails.send({
      from: defaultFrom,
      to,
      subject: "Verify your email address",
      html: emailHtml,
    });

    if (result.error) {
      console.error("Failed to send verification email:", result.error);
      return { success: false, error: result.error.message };
    }

    return { success: true, messageId: result.data?.id };
  } catch (error) {
    console.error("Failed to send verification email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(
  to: string,
  username: string,
  token: string,
  ipAddress?: string
): Promise<SendEmailResult> {
  if (!isEmailEnabled()) {
    console.log(`[DEV] Would send password reset email to ${to}`);
    console.log(`[DEV] Reset URL: ${appUrl}/reset-password?token=${token}`);
    return { success: true, messageId: "dev-mode" };
  }

  const resetUrl = `${appUrl}/reset-password?token=${token}`;

  const emailHtml = await render(
    React.createElement(PasswordResetEmail, {
      username,
      resetUrl,
      expiresInMinutes: 60,
      ipAddress,
    })
  );

  try {
    const result = await resend!.emails.send({
      from: defaultFrom,
      to,
      subject: "Reset your password",
      html: emailHtml,
    });

    if (result.error) {
      console.error("Failed to send password reset email:", result.error);
      return { success: false, error: result.error.message };
    }

    return { success: true, messageId: result.data?.id };
  } catch (error) {
    console.error("Failed to send password reset email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Send account locked notification email
 */
export async function sendAccountLockedEmail(
  to: string,
  username: string,
  lockDurationMinutes: number,
  failedAttempts: number,
  ipAddress?: string
): Promise<SendEmailResult> {
  if (!isEmailEnabled()) {
    console.log(`[DEV] Would send account locked email to ${to}`);
    return { success: true, messageId: "dev-mode" };
  }

  const unlockUrl = `${appUrl}/forgot-password`;
  const lastAttemptTime = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const emailHtml = await render(
    React.createElement(AccountLockedEmail, {
      username,
      lockDurationMinutes,
      failedAttempts,
      lastAttemptTime,
      ipAddress,
      unlockUrl,
    })
  );

  try {
    const result = await resend!.emails.send({
      from: defaultFrom,
      to,
      subject: "Security Alert: Your account has been temporarily locked",
      html: emailHtml,
    });

    if (result.error) {
      console.error("Failed to send account locked email:", result.error);
      return { success: false, error: result.error.message };
    }

    return { success: true, messageId: result.data?.id };
  } catch (error) {
    console.error("Failed to send account locked email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
