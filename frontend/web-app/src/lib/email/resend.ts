import { Resend } from "resend";

// Initialize Resend client
// API key is loaded from RESEND_API_KEY environment variable
const resendApiKey = process.env.RESEND_API_KEY;

if (!resendApiKey) {
  console.warn(
    "RESEND_API_KEY is not set. Email sending will be disabled in production."
  );
}

export const resend = resendApiKey ? new Resend(resendApiKey) : null;

// Default sender email
export const defaultFrom = process.env.EMAIL_FROM || "onboarding@resend.dev";

// Check if email sending is available
export function isEmailEnabled(): boolean {
  return resend !== null;
}
