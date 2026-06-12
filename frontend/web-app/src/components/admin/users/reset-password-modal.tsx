'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound, Loader2, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { AdminUser } from '@/types';

interface ResetPasswordModalProps {
  user: AdminUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (email: string) => Promise<void>;
}

export function ResetPasswordModal({
  user,
  open,
  onOpenChange,
  onConfirm,
}: ResetPasswordModalProps) {
  const t = useTranslations('admin.customers.resetModal');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      await onConfirm(user.email);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] overscroll-contain">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-balance">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('description')}{' '}
            <span className="font-medium">{user.email}</span>?
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <p className="text-sm text-amber-800 dark:text-amber-200">
            {t('warning')}
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {t('cancel')}
          </Button>
          <Button onClick={handleConfirm} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                {t('sending')}
              </>
            ) : (
              t('confirm')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
