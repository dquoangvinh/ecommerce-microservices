import { NextRequest, NextResponse } from "next/server";
import { render } from "@react-email/components";
import * as React from "react";
import {
  VerificationEmail,
  PasswordResetEmail,
  AccountLockedEmail,
} from "@/emails";

type Params = Promise<{ template: string }>;

// Sample data for email previews
const sampleData = {
  verification: {
    username: "John Doe",
    verificationUrl: "http://localhost:3000/verify-email?token=sample-token-123",
    expiresInHours: 24,
  },
  "password-reset": {
    username: "John Doe",
    resetUrl: "http://localhost:3000/reset-password?token=sample-token-456",
    expiresInMinutes: 60,
    ipAddress: "192.168.1.100",
  },
  "account-locked": {
    username: "John Doe",
    lockDurationMinutes: 15,
    failedAttempts: 5,
    lastAttemptTime: new Date().toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    ipAddress: "192.168.1.100",
    unlockUrl: "http://localhost:3000/forgot-password",
  },
};

/**
 * GET /api/emails/preview/[template]
 *
 * Preview email templates during development.
 * Available templates:
 * - /api/emails/preview/verification
 * - /api/emails/preview/password-reset
 * - /api/emails/preview/account-locked
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Params }
) {
  // Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Email preview is only available in development" },
      { status: 403 }
    );
  }

  const { template } = await params;

  let emailComponent: React.ReactElement | null = null;

  switch (template) {
    case "verification":
      emailComponent = React.createElement(
        VerificationEmail,
        sampleData.verification
      );
      break;
    case "password-reset":
      emailComponent = React.createElement(
        PasswordResetEmail,
        sampleData["password-reset"]
      );
      break;
    case "account-locked":
      emailComponent = React.createElement(
        AccountLockedEmail,
        sampleData["account-locked"]
      );
      break;
    default:
      return NextResponse.json(
        {
          error: "Template not found",
          availableTemplates: [
            "verification",
            "password-reset",
            "account-locked",
          ],
        },
        { status: 404 }
      );
  }

  try {
    const html = await render(emailComponent);
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html",
      },
    });
  } catch (error) {
    console.error("Email preview error:", error);
    return NextResponse.json(
      {
        error: "Failed to render email",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
