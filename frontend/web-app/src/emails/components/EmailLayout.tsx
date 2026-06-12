import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Tailwind,
} from "@react-email/components";
import * as React from "react";
import { EmailFooter } from "./EmailFooter";

interface EmailLayoutProps {
  preview: string;
  children: React.ReactNode;
}

export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans">
          <Container className="mx-auto py-8 px-4">
            <div className="bg-white rounded-lg shadow-lg overflow-hidden max-w-[600px] mx-auto">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-6">
                <h1 className="text-white text-2xl font-bold m-0 text-center">
                  E-Commerce
                </h1>
              </div>

              {/* Content */}
              <div className="px-8 py-8">{children}</div>

              {/* Footer */}
              <EmailFooter />
            </div>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
