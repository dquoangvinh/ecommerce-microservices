import { Hr, Link, Section, Text } from "@react-email/components";
import * as React from "react";

export function EmailFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <Section className="bg-gray-50 px-8 py-6">
      <Hr className="border-gray-200 my-4" />
      <Text className="text-gray-500 text-sm text-center m-0">
        &copy; {currentYear} E-Commerce. All rights reserved.
      </Text>
      <Text className="text-gray-400 text-xs text-center mt-2">
        This email was sent to you because you have an account with us.
        <br />
        <Link href="{{unsubscribeUrl}}" className="text-gray-500 underline">
          Manage email preferences
        </Link>
      </Text>
    </Section>
  );
}
