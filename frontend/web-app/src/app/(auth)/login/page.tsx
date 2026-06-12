'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Login page — error recovery only.
 *
 * Normal auth flow bypasses this page entirely:
 *   middleware → /api/signin (302) → Keycloak (zero flash)
 *
 * This page renders only when:
 *   1. OAuth error → /login?error=... (show error + retry button)
 *   2. Direct visit → /login (fallback: redirect to /api/signin)
 */
function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/';
  const error = searchParams.get('error');
  const t = useTranslations('auth.login');

  const [isRedirecting, setIsRedirecting] = useState(false);

  // Fallback: if someone visits /login directly (no error), redirect to Keycloak
  useEffect(() => {
    if (!error) {
      setIsRedirecting(true);
      signIn('keycloak', { callbackUrl });
    }
  }, [error, callbackUrl]);

  const handleRetry = () => {
    setIsRedirecting(true);
    signIn('keycloak', { callbackUrl });
  };

  // Direct visit without error: show brief loading then redirect
  if (!error) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
          <Loader2 className="h-8 w-8 motion-safe:animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t('redirecting')}</p>
        </CardContent>
      </Card>
    );
  }

  // Error flow: show error message + retry button
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-bold">{t('title')}</CardTitle>
        <CardDescription>{t('errorSubtitle')}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('loginFailed')}</span>
        </div>

        <Button
          onClick={handleRetry}
          className="w-full"
          disabled={isRedirecting}
          size="lg"
        >
          {isRedirecting ? (
            <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          {t('retry')}
        </Button>
      </CardContent>
    </Card>
  );
}

function LoginFormSkeleton() {
  return (
    <Card className="w-full max-w-md">
      <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-4 w-48" />
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFormSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
