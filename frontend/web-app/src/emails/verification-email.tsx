import { Heading, Section, Text } from "@react-email/components";
import * as React from "react";
import { EmailButton, EmailLayout } from "./components";

interface VerificationEmailProps {
  username: string;
  verificationUrl: string;
  expiresInHours?: number;
}

export function VerificationEmail({
  username,
  verificationUrl,
  expiresInHours = 24,
}: VerificationEmailProps) {
  return (
    <EmailLayout preview="Verify your email address">
      <Section>
        <Heading className="text-gray-800 text-2xl font-bold mb-4">
          Verify your email address
        </Heading>

        <Text className="text-gray-600 text-base mb-4">
          Hi {username},
        </Text>

        <Text className="text-gray-600 text-base mb-4">
          Welcome to E-Commerce! Please verify your email address by clicking
          the button below. This helps us ensure the security of your account.
        </Text>

        <Section className="text-center my-8">
          <EmailButton href={verificationUrl}>
            Verify Email Address
          </EmailButton>
        </Section>

        <Text className="text-gray-500 text-sm mb-4">
          This link will expire in {expiresInHours} hours.
        </Text>

        <Text className="text-gray-500 text-sm mb-4">
          If you didn&apos;t create an account with us, you can safely ignore
          this email.
        </Text>

        <Text className="text-gray-400 text-xs mt-6">
          If the button doesn&apos;t work, copy and paste this URL into your
          browser:
          <br />
          <span className="text-blue-600 break-all">{verificationUrl}</span>
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default VerificationEmail;
