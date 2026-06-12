import { Heading, Section, Text } from "@react-email/components";
import * as React from "react";
import { EmailButton, EmailLayout } from "./components";

interface PasswordResetEmailProps {
  username: string;
  resetUrl: string;
  expiresInMinutes?: number;
  ipAddress?: string;
}

export function PasswordResetEmail({
  username,
  resetUrl,
  expiresInMinutes = 60,
  ipAddress,
}: PasswordResetEmailProps) {
  return (
    <EmailLayout preview="Reset your password">
      <Section>
        <Heading className="text-gray-800 text-2xl font-bold mb-4">
          Reset your password
        </Heading>

        <Text className="text-gray-600 text-base mb-4">
          Hi {username},
        </Text>

        <Text className="text-gray-600 text-base mb-4">
          We received a request to reset your password. Click the button below
          to choose a new password.
        </Text>

        <Section className="text-center my-8">
          <EmailButton href={resetUrl}>
            Reset Password
          </EmailButton>
        </Section>

        <Text className="text-gray-500 text-sm mb-4">
          This link will expire in {expiresInMinutes} minutes.
        </Text>

        {ipAddress && (
          <Text className="text-gray-400 text-xs mb-4">
            This request was made from IP address: {ipAddress}
          </Text>
        )}

        <Section className="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-6">
          <Text className="text-yellow-800 text-sm m-0">
            <strong>Security Notice:</strong> If you didn&apos;t request a
            password reset, please ignore this email. Your password will remain
            unchanged.
          </Text>
        </Section>

        <Text className="text-gray-400 text-xs mt-6">
          If the button doesn&apos;t work, copy and paste this URL into your
          browser:
          <br />
          <span className="text-blue-600 break-all">{resetUrl}</span>
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default PasswordResetEmail;
