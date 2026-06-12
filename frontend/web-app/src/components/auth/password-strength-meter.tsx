'use client';

import { useState, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Check, X, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface PasswordPolicy {
  minLength: number;
  maxLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
  requireSpecialChar: boolean;
  minStrengthScore: number;
  showStrengthFeedback: boolean;
}

interface ValidationResult {
  valid: boolean;
  violations: string[];
  strengthScore: number;
  strengthLabel: string;
}

interface PasswordStrengthMeterProps {
  value: string;
  onChange: (value: string) => void;
  username?: string;
  email?: string;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  showToggle?: boolean;
  autoComplete?: string;
  className?: string;
  onValidationChange?: (result: ValidationResult | null) => void;
}

const DEFAULT_POLICY: PasswordPolicy = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireDigit: true,
  requireSpecialChar: true,
  minStrengthScore: 2,
  showStrengthFeedback: true,
};

const STRENGTH_COLORS: Record<number, string> = {
  0: 'bg-red-500',
  1: 'bg-orange-500',
  2: 'bg-yellow-500',
  3: 'bg-lime-500',
  4: 'bg-green-500',
};

const STRENGTH_LABELS: Record<number, string> = {
  0: 'Rất yếu',
  1: 'Yếu',
  2: 'Trung bình',
  3: 'Tốt',
  4: 'Mạnh',
};

export function PasswordStrengthMeter({
  value,
  onChange,
  username = '',
  email = '',
  label = 'Password',
  placeholder = 'Enter password',
  disabled = false,
  showToggle = true,
  autoComplete = 'new-password',
  className,
  onValidationChange,
}: PasswordStrengthMeterProps) {
  const [policy, setPolicy] = useState<PasswordPolicy>(DEFAULT_POLICY);
  const [showPassword, setShowPassword] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  // Fetch password policy on mount
  useEffect(() => {
    const fetchPolicy = async () => {
      try {
        const response = await fetch('/api/auth/password-policy');
        if (response.ok) {
          const data = await response.json();
          if (data.data) {
            setPolicy(data.data);
          }
        }
      } catch (error) {
        console.warn('Failed to fetch password policy, using defaults');
      }
    };
    fetchPolicy();
  }, []);

  // Client-side validation (real-time feedback without API call)
  const clientValidation = useMemo(() => {
    if (!value) {
      return null;
    }

    const violations: string[] = [];

    // Length check
    if (value.length < policy.minLength) {
      violations.push(`Ít nhất ${policy.minLength} ký tự`);
    }
    if (value.length > policy.maxLength) {
      violations.push(`Tối đa ${policy.maxLength} ký tự`);
    }

    // Character type checks
    if (policy.requireUppercase && !/[A-Z]/.test(value)) {
      violations.push('Một chữ cái viết hoa');
    }
    if (policy.requireLowercase && !/[a-z]/.test(value)) {
      violations.push('Một chữ cái viết thường');
    }
    if (policy.requireDigit && !/[0-9]/.test(value)) {
      violations.push('Một chữ số');
    }
    if (policy.requireSpecialChar && !/[!@#$%^&*()_+\-=\[\]{}|;':",./<>?\\`~]/.test(value)) {
      violations.push('Một ký tự đặc biệt');
    }

    // Context checks
    if (username && username.length >= 3 && value.toLowerCase().includes(username.toLowerCase())) {
      violations.push('Không được chứa tên đăng nhập');
    }
    if (email) {
      const emailPrefix = email.split('@')[0]?.toLowerCase();
      if (emailPrefix && emailPrefix.length >= 3 && value.toLowerCase().includes(emailPrefix)) {
        violations.push('Không được chứa email');
      }
    }

    // Calculate strength score
    let strengthScore = 0;
    if (value.length >= 8) strengthScore++;
    if (value.length >= 12) strengthScore++;
    if (value.length >= 16) strengthScore++;

    let charTypes = 0;
    if (/[A-Z]/.test(value)) charTypes++;
    if (/[a-z]/.test(value)) charTypes++;
    if (/[0-9]/.test(value)) charTypes++;
    if (/[!@#$%^&*()_+\-=\[\]{}|;':",./<>?\\`~]/.test(value)) charTypes++;

    if (charTypes >= 3) strengthScore++;
    if (charTypes >= 4) strengthScore++;

    // Penalize common patterns
    if (/123|abc|qwerty|password|letmein|welcome|admin|login/i.test(value)) {
      strengthScore = Math.max(0, strengthScore - 1);
    }
    if (/(.)\1{2,}/.test(value)) {
      strengthScore = Math.max(0, strengthScore - 1);
    }

    strengthScore = Math.min(4, strengthScore);

    return {
      valid: violations.length === 0 && strengthScore >= policy.minStrengthScore,
      violations,
      strengthScore,
      strengthLabel: STRENGTH_LABELS[strengthScore] || 'Unknown',
    };
  }, [value, policy, username, email]);

  // Use client-side validation only
  useEffect(() => {
    setValidation(clientValidation);
    onValidationChange?.(clientValidation);
  }, [clientValidation, onValidationChange]);

  // Use client validation for immediate feedback, server validation when available
  const displayValidation = validation || clientValidation;
  const strengthScore = displayValidation?.strengthScore ?? 0;

  // Requirements list
  const requirements = useMemo(() => {
    const reqs = [];
    if (policy.minLength > 0) {
      reqs.push({
        label: `Ít nhất ${policy.minLength} ký tự`,
        met: value.length >= policy.minLength,
      });
    }
    if (policy.requireUppercase) {
      reqs.push({
        label: 'Một chữ cái viết hoa',
        met: /[A-Z]/.test(value),
      });
    }
    if (policy.requireLowercase) {
      reqs.push({
        label: 'Một chữ cái viết thường',
        met: /[a-z]/.test(value),
      });
    }
    if (policy.requireDigit) {
      reqs.push({
        label: 'Một chữ số',
        met: /[0-9]/.test(value),
      });
    }
    if (policy.requireSpecialChar) {
      reqs.push({
        label: 'Một ký tự đặc biệt',
        met: /[!@#$%^&*()_+\-=\[\]{}|;':",./<>?\\`~]/.test(value),
      });
    }
    return reqs;
  }, [value, policy]);

  return (
    <div className={cn('space-y-2', className)}>
      <label className="text-sm font-medium" htmlFor="password">{label}</label>
      <div className="relative">
        <Input
          id="password"
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-describedby="password-requirements"
          className={cn(
            'pr-10',
            displayValidation && !displayValidation.valid && value && 'border-destructive'
          )}
        />
        {showToggle && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Strength meter */}
      {value && policy.showStrengthFeedback && (
        <div className="space-y-2">
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  level <= strengthScore ? STRENGTH_COLORS[strengthScore] : 'bg-muted'
                )}
              />
            ))}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground" aria-live="polite">
              Độ mạnh: <span className="font-medium">{displayValidation?.strengthLabel}</span>
            </span>
          </div>
        </div>
      )}

      {/* Requirements checklist — always visible so user knows rules before typing */}
      <div id="password-requirements" className="space-y-1">
        {requirements.map((req, index) => (
          <div
            key={index}
            className={cn(
              'flex items-center gap-2 text-xs',
              !value ? 'text-muted-foreground' : req.met ? 'text-green-600' : 'text-muted-foreground'
            )}
          >
            {!value ? (
              <X className="h-3 w-3" />
            ) : req.met ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            {req.label}
          </div>
        ))}
      </div>

      {/* Breach warning */}
      {displayValidation?.violations.some((v) => v.includes('breach')) && (
        <div className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0" />
          <span>Mật khẩu này đã bị rò rỉ trong các vụ vi phạm dữ liệu. Vui lòng chọn mật khẩu khác.</span>
        </div>
      )}
    </div>
  );
}
