'use client';

import { useState, useMemo, useCallback } from 'react';
import { MessageSquare, Eye, Type } from 'lucide-react';

import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface GiftMessageInputProps {
  /** Current message value */
  value: string;
  /** Callback when message changes */
  onChange: (message: string) => void;
  /** Maximum character limit */
  maxLength?: number;
  /** Placeholder text */
  placeholder?: string;
  /** Whether input is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Show character count */
  showCharCount?: boolean;
  /** Show preview button */
  showPreview?: boolean;
  /** Label text */
  label?: string;
}

// Sample gift message templates for Vietnam market
const MESSAGE_TEMPLATES = [
  'Chuc ban sinh nhat vui ve!',
  'Chuc mung nam moi, van su nhu y!',
  'Chuc mung ngay cuoi, tram nam hanh phuc!',
  'Gui tang ban voi tat ca yeu thuong.',
  'Chuc ban luon vui ve va hanh phuc!',
  'Cam on ban da luon o ben toi.',
];

/**
 * GiftMessageInput Component
 * Textarea for entering a personal gift message with character limit
 */
export function GiftMessageInput({
  value,
  onChange,
  maxLength = 200,
  placeholder = 'Nhap loi nhan cho nguoi nhan qua...',
  disabled = false,
  className,
  showCharCount = true,
  showPreview = true,
  label = 'Loi nhan qua tang',
}: GiftMessageInputProps) {
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const charCount = value.length;
  const charRemaining = maxLength - charCount;
  const isNearLimit = charRemaining <= 20;
  const isAtLimit = charRemaining <= 0;

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      if (newValue.length <= maxLength) {
        onChange(newValue);
      }
    },
    [onChange, maxLength]
  );

  const handleTemplateSelect = useCallback(
    (template: string) => {
      if (template.length <= maxLength) {
        onChange(template);
      }
      setShowTemplates(false);
    },
    [onChange, maxLength]
  );

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <label
          htmlFor="gift-message"
          className="text-sm font-medium flex items-center gap-2"
        >
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
          {label}
        </label>

        <div className="flex items-center gap-1">
          {/* Template button */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setShowTemplates(!showTemplates)}
            disabled={disabled}
          >
            <Type className="h-3 w-3 mr-1" />
            Mau
          </Button>

          {/* Preview button */}
          {showPreview && value && (
            <Dialog open={showPreviewDialog} onOpenChange={setShowPreviewDialog}>
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  disabled={disabled}
                >
                  <Eye className="h-3 w-3 mr-1" />
                  Xem truoc
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Xem truoc loi nhan</DialogTitle>
                </DialogHeader>
                <GiftMessagePreview message={value} />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Template suggestions */}
      {showTemplates && (
        <div className="flex flex-wrap gap-2 p-3 rounded-lg bg-muted/50 border">
          {MESSAGE_TEMPLATES.map((template, index) => (
            <Button
              key={index}
              type="button"
              variant="outline"
              size="sm"
              className="h-auto py-1.5 px-2.5 text-xs whitespace-normal text-left"
              onClick={() => handleTemplateSelect(template)}
              disabled={disabled}
            >
              {template}
            </Button>
          ))}
        </div>
      )}

      {/* Textarea */}
      <div className="relative">
        <Textarea
          id="gift-message"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'min-h-[80px] resize-none',
            isAtLimit && 'border-destructive focus-visible:ring-destructive'
          )}
          maxLength={maxLength}
        />

        {/* Character count */}
        {showCharCount && (
          <div
            className={cn(
              'absolute bottom-2 right-2 text-xs',
              isAtLimit
                ? 'text-destructive'
                : isNearLimit
                ? 'text-amber-600 dark:text-amber-500'
                : 'text-muted-foreground'
            )}
          >
            {charCount}/{maxLength}
          </div>
        )}
      </div>

      {/* Warning when near limit */}
      {isNearLimit && !isAtLimit && (
        <p className="text-xs text-amber-600 dark:text-amber-500">
          Con lai {charRemaining} ky tu
        </p>
      )}

      {/* Error when at limit */}
      {isAtLimit && (
        <p className="text-xs text-destructive">
          Da dat gioi han ky tu
        </p>
      )}
    </div>
  );
}

/**
 * Gift message preview component showing how message will appear
 */
export function GiftMessagePreview({
  message,
  recipientName,
  senderName,
  className,
}: {
  message: string;
  recipientName?: string;
  senderName?: string;
  className?: string;
}) {
  if (!message) {
    return (
      <div className={cn('text-center text-muted-foreground py-8', className)}>
        <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Chua co loi nhan</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative p-6 rounded-lg bg-gradient-to-br from-rose-50 to-amber-50',
        'dark:from-rose-950/30 dark:to-amber-950/30',
        'border border-rose-200/50 dark:border-rose-800/50',
        className
      )}
    >
      {/* Decorative elements */}
      <div className="absolute top-3 left-3 text-rose-300 dark:text-rose-700">
        <svg
          className="w-6 h-6"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
        </svg>
      </div>

      {/* Message content */}
      <div className="text-center space-y-4">
        {recipientName && (
          <p className="text-sm text-muted-foreground">
            Gui toi: <span className="font-medium">{recipientName}</span>
          </p>
        )}

        <p className="text-lg italic leading-relaxed whitespace-pre-wrap">
          {message}
        </p>

        {senderName && (
          <p className="text-sm text-muted-foreground">
            Tu: <span className="font-medium">{senderName}</span>
          </p>
        )}
      </div>

      {/* Decorative closing quote */}
      <div className="absolute bottom-3 right-3 text-rose-300 dark:text-rose-700 rotate-180">
        <svg
          className="w-6 h-6"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Compact message display for order summary
 */
export function GiftMessageCompact({
  message,
  maxLength = 50,
  className,
}: {
  message: string;
  maxLength?: number;
  className?: string;
}) {
  const truncatedMessage = useMemo(() => {
    if (message.length <= maxLength) return message;
    return message.slice(0, maxLength).trim() + '...';
  }, [message, maxLength]);

  if (!message) return null;

  return (
    <div className={cn('flex items-start gap-2 text-sm', className)}>
      <MessageSquare className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
      <p className="text-muted-foreground italic">
        &ldquo;{truncatedMessage}&rdquo;
      </p>
    </div>
  );
}
