import { Button } from "@react-email/components";
import * as React from "react";

interface EmailButtonProps {
  href: string;
  children: React.ReactNode;
}

export function EmailButton({ href, children }: EmailButtonProps) {
  return (
    <Button
      href={href}
      className="bg-blue-600 text-white font-semibold py-3 px-8 rounded-lg no-underline text-center inline-block"
    >
      {children}
    </Button>
  );
}
