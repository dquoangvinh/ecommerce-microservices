'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Clock, RefreshCw, AlertTriangle, LogOut, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

/**
 * Props for SessionTimeoutWarning component
 */
export interface SessionTimeoutWarningProps {
  /** Whether the warning modal is open */
  open: boolean;
  /** Callback to close modal */
  onOpenChange: (open: boolean) => void;
  /** Remaining time in milliseconds */
  remainingTime: number | null;
  /** Callback to extend session */
  onExtendSession: () => Promise<void>;
  /** Callback when session expires */
  onSessionExpire?: () => void;
  /** Callback to save form data */
  onSaveData?: () => Promise<void>;
  /** Whether session extension is loading */
  isLoading?: boolean;
  /** Grace period in milliseconds (default: 60000 - 1 minute) */
  gracePeriod?: number;
  /** Total timeout duration in milliseconds (for progress bar) */
  totalTimeout?: number;
}

/**
 * Session timeout warning modal
 * Shows countdown and options to extend session or save data
 */
export function SessionTimeoutWarning({
  open,
  onOpenChange,
  remainingTime,
  onExtendSession,
  onSessionExpire,
  onSaveData,
  isLoading = false,
  gracePeriod = 60000, // 1 minute
  totalTimeout = 300000, // 5 minutes warning period
}: SessionTimeoutWarningProps) {
  const [isSaving, setIsSaving] = useState(false);
  const hasExpiredRef = useRef(false);

  // Format remaining time
  const formatTime = (ms: number): string => {
    if (ms <= 0) return '0:00';
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Calculate progress percentage
  const progressPercentage = remainingTime
    ? Math.max(0, Math.min(100, (remainingTime / totalTimeout) * 100))
    : 0;

  // Check if in grace period
  const isInGracePeriod = remainingTime !== null && remainingTime <= gracePeriod;

  // Handle session expiration
  useEffect(() => {
    if (remainingTime !== null && remainingTime <= 0 && !hasExpiredRef.current) {
      hasExpiredRef.current = true;
      onSessionExpire?.();
    }
  }, [remainingTime, onSessionExpire]);

  // Reset expired ref when modal closes
  useEffect(() => {
    if (!open) {
      hasExpiredRef.current = false;
    }
  }, [open]);

  // Handle save data
  const handleSaveData = async () => {
    if (!onSaveData) return;
    setIsSaving(true);
    try {
      await onSaveData();
    } finally {
      setIsSaving(false);
    }
  };

  // Handle extend session
  const handleExtendSession = async () => {
    await onExtendSession();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-yellow-600">
            <AlertTriangle className="h-5 w-5" />
            Phien sap het han
          </DialogTitle>
          <DialogDescription>
            Phien lam viec cua ban sap het han vi khong co hoat dong.
            Du lieu chua luu se bi mat.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Countdown display */}
          <SessionCountdown
            remainingTime={remainingTime}
            isUrgent={isInGracePeriod}
          />

          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Thoi gian con lai</span>
              <span>{formatTime(remainingTime || 0)}</span>
            </div>
            <Progress
              value={progressPercentage}
              className={cn(
                'h-2',
                isInGracePeriod && '[&>div]:bg-destructive'
              )}
            />
          </div>

          {/* Warning message */}
          {isInGracePeriod && (
            <Alert variant="destructive" className="py-2">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                Con {formatTime(remainingTime || 0)} truoc khi phien het han!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          {onSaveData && (
            <Button
              variant="outline"
              onClick={handleSaveData}
              disabled={isSaving || isLoading}
              className="w-full sm:w-auto"
            >
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? 'Dang luu...' : 'Luu du lieu'}
            </Button>
          )}
          <Button
            onClick={handleExtendSession}
            disabled={isLoading}
            className="w-full sm:w-auto"
          >
            <RefreshCw className={cn('h-4 w-4 mr-2', isLoading && 'animate-spin')} />
            {isLoading ? 'Dang gia han...' : 'Gia han phien'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Props for SessionCountdown component
 */
export interface SessionCountdownProps {
  /** Remaining time in milliseconds */
  remainingTime: number | null;
  /** Whether countdown is urgent (changes styling) */
  isUrgent?: boolean;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Show icon */
  showIcon?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Countdown timer display component
 */
export function SessionCountdown({
  remainingTime,
  isUrgent = false,
  size = 'lg',
  showIcon = true,
  className,
}: SessionCountdownProps) {
  // Format time for display
  const formatTime = (ms: number): { minutes: string; seconds: string } => {
    if (ms <= 0) return { minutes: '0', seconds: '00' };
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return {
      minutes: minutes.toString(),
      seconds: seconds.toString().padStart(2, '0'),
    };
  };

  const { minutes, seconds } = formatTime(remainingTime || 0);

  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl',
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-4',
        className
      )}
    >
      {showIcon && (
        <div
          className={cn(
            'mb-2 rounded-full p-3',
            isUrgent ? 'bg-destructive/10 text-destructive' : 'bg-yellow-100 text-yellow-600'
          )}
        >
          <Clock className={cn(size === 'sm' ? 'h-5 w-5' : 'h-8 w-8')} />
        </div>
      )}

      <div
        className={cn(
          'font-mono font-bold tabular-nums',
          sizeClasses[size],
          isUrgent ? 'text-destructive animate-pulse' : 'text-foreground'
        )}
      >
        <span>{minutes}</span>
        <span className="mx-1">:</span>
        <span>{seconds}</span>
      </div>

      <p
        className={cn(
          'mt-1 text-xs',
          isUrgent ? 'text-destructive' : 'text-muted-foreground'
        )}
      >
        {isUrgent ? 'Sap het han!' : 'phut con lai'}
      </p>
    </div>
  );
}

/**
 * Props for SessionTimeoutBanner component
 */
export interface SessionTimeoutBannerProps {
  /** Remaining time in milliseconds */
  remainingTime: number | null;
  /** Callback to extend session */
  onExtendSession?: () => void;
  /** Whether session is in warning state */
  isWarning?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Compact banner for session timeout warning
 */
export function SessionTimeoutBanner({
  remainingTime,
  onExtendSession,
  isWarning = false,
  className,
}: SessionTimeoutBannerProps) {
  if (!isWarning || remainingTime === null) {
    return null;
  }

  const formatTime = (ms: number): string => {
    if (ms <= 0) return '0:00';
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const isUrgent = remainingTime <= 60000; // Less than 1 minute

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 px-4 py-2 rounded-lg',
        isUrgent
          ? 'bg-destructive text-destructive-foreground'
          : 'bg-yellow-100 text-yellow-800',
        className
      )}
    >
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4" />
        <span className="text-sm font-medium">
          Con {formatTime(remainingTime)}
        </span>
        <span className="text-sm">
          {isUrgent ? 'Phien sap het han!' : 'truoc khi phien het han'}
        </span>
      </div>

      {onExtendSession && (
        <Button
          variant={isUrgent ? 'secondary' : 'outline'}
          size="sm"
          onClick={onExtendSession}
          className="h-7 text-xs"
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          Gia han
        </Button>
      )}
    </div>
  );
}

/**
 * Hook for managing session timeout with form data persistence
 */
export interface UseCheckoutSessionConfig {
  /** Form data to save before timeout */
  formData?: Record<string, unknown>;
  /** Storage key for persisted data */
  storageKey?: string;
  /** Callback when data is saved */
  onDataSaved?: () => void;
}

export function useCheckoutSession(config: UseCheckoutSessionConfig = {}) {
  const { formData, storageKey = 'checkout_form_data', onDataSaved } = config;

  // Save form data to localStorage
  const saveFormData = useCallback(async () => {
    if (!formData) return;

    try {
      const dataToSave = {
        data: formData,
        timestamp: Date.now(),
        expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
      };
      localStorage.setItem(storageKey, JSON.stringify(dataToSave));
      onDataSaved?.();
    } catch (error) {
      console.error('Failed to save form data:', error);
    }
  }, [formData, storageKey, onDataSaved]);

  // Load saved form data
  const loadSavedData = useCallback((): Record<string, unknown> | null => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return null;

      const parsed = JSON.parse(saved);
      if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
        localStorage.removeItem(storageKey);
        return null;
      }

      return parsed.data;
    } catch {
      return null;
    }
  }, [storageKey]);

  // Clear saved data
  const clearSavedData = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch (error) {
      console.error('Failed to clear saved data:', error);
    }
  }, [storageKey]);

  // Check if there's saved data
  const hasSavedData = useCallback((): boolean => {
    return loadSavedData() !== null;
  }, [loadSavedData]);

  return {
    saveFormData,
    loadSavedData,
    clearSavedData,
    hasSavedData,
  };
}

/**
 * Activity tracker component
 * Renders nothing but tracks user activity
 */
export interface ActivityTrackerProps {
  /** Callback on user activity */
  onActivity?: () => void;
  /** Events to track */
  events?: (keyof WindowEventMap)[];
  /** Debounce delay in ms */
  debounceDelay?: number;
}

export function ActivityTracker({
  onActivity,
  events = ['mousedown', 'keydown', 'scroll', 'touchstart'],
  debounceDelay = 1000,
}: ActivityTrackerProps) {
  const lastActivityRef = useRef<number>(Date.now());
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!onActivity) return;

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current < debounceDelay) return;

      lastActivityRef.current = now;

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        onActivity();
      }, 100);
    };

    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [onActivity, events, debounceDelay]);

  return null;
}

export default SessionTimeoutWarning;
