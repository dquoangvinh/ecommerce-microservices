'use client';

import { AlertCircle, Check, X } from 'lucide-react';

interface PasswordRequirement {
  label: string;
  validator: (password: string) => boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  {
    label: 'Ít nhất 8 ký tự',
    validator: (password) => password.length >= 8,
  },
  {
    label: 'Ít nhất một chữ hoa (A-Z)',
    validator: (password) => /[A-Z]/.test(password),
  },
  {
    label: 'Ít nhất một chữ thường (a-z)',
    validator: (password) => /[a-z]/.test(password),
  },
  {
    label: 'Ít nhất một số (0-9)',
    validator: (password) => /\d/.test(password),
  },
];

interface PasswordRequirementsProps {
  password: string;
  showTitle?: boolean;
}

/**
 * Password requirements checklist component.
 *
 * Displays a list of password requirements with visual feedback
 * showing which requirements are met as the user types.
 */
export function PasswordRequirements({
  password,
  showTitle = true,
}: PasswordRequirementsProps) {
  const allValid = password
    ? passwordRequirements.every((req) => req.validator(password))
    : false;

  return (
    <div className="rounded-lg bg-muted/50 p-3 space-y-2">
      {showTitle && (
        <p className="text-sm font-medium text-muted-foreground flex items-center">
          <AlertCircle className="h-4 w-4 mr-2" />
          Yêu cầu mật khẩu:
        </p>
      )}
      <ul className="space-y-1">
        {passwordRequirements.map((req, index) => {
          const isValid = password ? req.validator(password) : false;
          return (
            <li
              key={index}
              className={`text-sm flex items-center gap-2 ${
                password
                  ? isValid
                    ? 'text-green-600'
                    : 'text-red-600'
                  : 'text-muted-foreground'
              }`}
            >
              {password ? (
                isValid ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <X className="h-4 w-4" />
                )
              ) : (
                <div className="h-4 w-4 rounded-full border border-muted-foreground/40" />
              )}
              {req.label}
            </li>
          );
        })}
      </ul>
      {password && allValid && (
        <p className="text-sm text-green-600 font-medium flex items-center mt-2">
          <Check className="h-4 w-4 mr-2" />
          Mật khẩu đáp ứng tất cả yêu cầu!
        </p>
      )}
    </div>
  );
}

/**
 * Check if a password meets all requirements.
 */
export function isPasswordValid(password: string): boolean {
  return passwordRequirements.every((req) => req.validator(password));
}

/**
 * Get the password strength score (0-4).
 */
export function getPasswordStrength(password: string): number {
  return passwordRequirements.filter((req) => req.validator(password)).length;
}
