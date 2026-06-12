'use client';

import Link from 'next/link';
import { Phone, MessageCircle, HelpCircle, Clock, Mail } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CustomerSupportProps {
  /** Additional CSS classes */
  className?: string;
  /** Show compact version */
  compact?: boolean;
  /** Phone number to display */
  phoneNumber?: string;
  /** Support hours text */
  supportHours?: string;
}

// Default support configuration
const defaultConfig = {
  phoneNumber: '1900 1234',
  phoneNumberFull: '+84 1900 1234',
  supportHours: '8:00 - 22:00 hàng ngày',
  email: 'support@example.com',
  faqUrl: '/faq',
  chatUrl: '/chat',
};

/**
 * Customer support component for checkout
 * Shows hotline number and support options
 */
export function CustomerSupport({
  className,
  compact = false,
  phoneNumber = defaultConfig.phoneNumber,
  supportHours = defaultConfig.supportHours,
}: CustomerSupportProps) {
  if (compact) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <Phone className="h-3 w-3 text-muted-foreground" />
        <a
          href={`tel:${phoneNumber.replace(/\s/g, '')}`}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {phoneNumber}
        </a>
      </div>
    );
  }

  return (
    <div className={cn('space-y-2', className)}>
      {/* Main hotline */}
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center h-8 w-8 bg-primary/10 rounded-full">
          <Phone className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground">Cần hỗ trợ?</p>
          <a
            href={`tel:${phoneNumber.replace(/\s/g, '')}`}
            className="text-sm font-semibold text-foreground hover:text-primary transition-colors"
          >
            {phoneNumber}
          </a>
        </div>
      </div>

      {/* Support hours */}
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <Clock className="h-3 w-3" />
        <span>{supportHours}</span>
      </div>

      {/* FAQ Link */}
      <Link
        href={defaultConfig.faqUrl}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <HelpCircle className="h-3 w-3" />
        <span>Câu hỏi thường gặp</span>
      </Link>
    </div>
  );
}

/**
 * Inline customer support badge
 */
export function CustomerSupportInline({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <a
        href={`tel:${defaultConfig.phoneNumber.replace(/\s/g, '')}`}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <Phone className="h-3 w-3" />
        <span>{defaultConfig.phoneNumber}</span>
      </a>
      <span className="text-muted-foreground/30">|</span>
      <Link
        href={defaultConfig.faqUrl}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <HelpCircle className="h-3 w-3" />
        <span>FAQ</span>
      </Link>
    </div>
  );
}

/**
 * Customer support popover with full details
 */
export function CustomerSupportPopover({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {children || (
          <Button
            variant="ghost"
            size="sm"
            className={cn('gap-1.5 h-auto py-1 px-2', className)}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="text-xs">Cần hỗ trợ?</span>
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-64 p-4" align="end">
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Hỗ trợ khách hàng</h4>

          {/* Hotline */}
          <a
            href={`tel:${defaultConfig.phoneNumber.replace(/\s/g, '')}`}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors"
          >
            <div className="flex items-center justify-center h-8 w-8 bg-primary/10 rounded-full">
              <Phone className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">{defaultConfig.phoneNumber}</p>
              <p className="text-[10px] text-muted-foreground">Gọi ngay</p>
            </div>
          </a>

          {/* Email */}
          <a
            href={`mailto:${defaultConfig.email}`}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors"
          >
            <div className="flex items-center justify-center h-8 w-8 bg-blue-100 dark:bg-blue-900 rounded-full">
              <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium">Email</p>
              <p className="text-[10px] text-muted-foreground">{defaultConfig.email}</p>
            </div>
          </a>

          {/* Chat */}
          <Link
            href={defaultConfig.chatUrl}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors"
          >
            <div className="flex items-center justify-center h-8 w-8 bg-green-100 dark:bg-green-900 rounded-full">
              <MessageCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm font-medium">Chat trực tuyến</p>
              <p className="text-[10px] text-muted-foreground">Phản hồi nhanh</p>
            </div>
          </Link>

          {/* Support hours */}
          <div className="pt-2 border-t">
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>Giờ làm việc: {defaultConfig.supportHours}</span>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Floating help button for checkout
 */
export function FloatingHelpButton({ className }: { className?: string }) {
  return (
    <CustomerSupportPopover>
      <Button
        variant="outline"
        size="icon"
        className={cn(
          'fixed bottom-4 right-4 h-12 w-12 rounded-full shadow-lg z-40',
          className
        )}
      >
        <HelpCircle className="h-5 w-5" />
        <span className="sr-only">Hỗ trợ khách hàng</span>
      </Button>
    </CustomerSupportPopover>
  );
}
