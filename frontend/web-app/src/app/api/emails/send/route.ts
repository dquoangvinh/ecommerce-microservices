import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendAccountLockedEmail,
} from "@/lib/email";

// Request schemas for each email type
const verificationSchema = z.object({
  type: z.literal("verification"),
  to: z.string().email(),
  username: z.string().min(1),
  token: z.string().min(1),
});

const passwordResetSchema = z.object({
  type: z.literal("password-reset"),
  to: z.string().email(),
  username: z.string().min(1),
  token: z.string().min(1),
  ipAddress: z.string().optional(),
});

const accountLockedSchema = z.object({
  type: z.literal("account-locked"),
  to: z.string().email(),
  username: z.string().min(1),
  lockDurationMinutes: z.number().positive(),
  failedAttempts: z.number().positive(),
  ipAddress: z.string().optional(),
});

const emailRequestSchema = z.discriminatedUnion("type", [
  verificationSchema,
  passwordResetSchema,
  accountLockedSchema,
]);

// Internal API key for server-to-server communication
// This should be set in environment and validated
const INTERNAL_API_KEY = process.env.INTERNAL_EMAIL_API_KEY;

/**
 * POST /api/emails/send
 *
 * Internal API endpoint for sending transactional emails.
 * Called by backend services (user-service, notification-service).
 *
 * Authentication: X-Internal-API-Key header
 */
export async function POST(request: NextRequest) {
  // Validate internal API key (skip in development)
  if (process.env.NODE_ENV === "production") {
    const apiKey = request.headers.get("X-Internal-API-Key");
    if (!INTERNAL_API_KEY || apiKey !== INTERNAL_API_KEY) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
  }

  try {
    const body = await request.json();

    // Validate request body
    const parseResult = emailRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    let result;

    switch (data.type) {
      case "verification":
        result = await sendVerificationEmail(data.to, data.username, data.token);
        break;
      case "password-reset":
        result = await sendPasswordResetEmail(
          data.to,
          data.username,
          data.token,
          data.ipAddress
        );
        break;
      case "account-locked":
        result = await sendAccountLockedEmail(
          data.to,
          data.username,
          data.lockDurationMinutes,
          data.failedAttempts,
          data.ipAddress
        );
        break;
    }

    if (result.success) {
      return NextResponse.json({
        success: true,
        messageId: result.messageId,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Email send error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
