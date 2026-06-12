import { Heading, Section, Text } from "@react-email/components";
import * as React from "react";
import { EmailButton, EmailLayout } from "./components";

interface AccountLockedEmailProps {
  username: string;
  lockDurationMinutes: number;
  failedAttempts: number;
  lastAttemptTime: string;
  ipAddress?: string;
  unlockUrl?: string;
}

export function AccountLockedEmail({
  username,
  lockDurationMinutes,
  failedAttempts,
  lastAttemptTime,
  ipAddress,
  unlockUrl,
}: AccountLockedEmailProps) {
  return (
    <EmailLayout preview="Your account has been temporarily locked">
      <Section>
        <Heading className="text-gray-800 text-2xl font-bold mb-4">
          Account Temporarily Locked
        </Heading>

        <Text className="text-gray-600 text-base mb-4">
          Hi {username},
        </Text>

        <Section className="bg-red-50 border-l-4 border-red-400 p-4 my-6">
          <Text className="text-red-800 text-sm m-0">
            <strong>Security Alert:</strong> Your account has been temporarily
            locked due to multiple failed login attempts.
          </Text>
        </Section>

        <Text className="text-gray-600 text-base mb-4">
          We detected {failedAttempts} failed login attempts on your account.
          To protect your account, we&apos;ve temporarily locked it for{" "}
          {lockDurationMinutes} minutes.
        </Text>

        <Section className="bg-gray-50 rounded-lg p-4 my-6">
          <Text className="text-gray-700 text-sm m-0">
            <strong>Details:</strong>
          </Text>
          <Text className="text-gray-600 text-sm m-0 mt-2">
            Failed attempts: {failedAttempts}
            <br />
            Last attempt: {lastAttemptTime}
            {ipAddress && (
              <>
                <br />
                IP Address: {ipAddress}
              </>
            )}
          </Text>
        </Section>

        <Text className="text-gray-600 text-base mb-4">
          If this was you, please wait {lockDurationMinutes} minutes and try
          again with the correct password. If you&apos;ve forgotten your
          password, you can reset it.
        </Text>

        {unlockUrl && (
          <Section className="text-center my-8">
            <EmailButton href={unlockUrl}>
              Reset Password
            </EmailButton>
          </Section>
        )}

        <Section className="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-6">
          <Text className="text-yellow-800 text-sm m-0">
            <strong>Wasn&apos;t you?</strong> If you didn&apos;t attempt to log
            in, someone may be trying to access your account. We recommend
            resetting your password immediately.
          </Text>
        </Section>
      </Section>
    </EmailLayout>
  );
}

export default AccountLockedEmail;
