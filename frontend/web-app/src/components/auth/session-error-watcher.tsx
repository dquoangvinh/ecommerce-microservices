'use client';

import { useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';

/**
 * Force sign-out when the refresh flow fails.
 *
 * NextAuth's jwt callback sets `session.error = 'RefreshAccessTokenError'`
 * when Keycloak rejects the refresh_token (idle timeout exceeded, revoked,
 * etc.). Without this watcher the user stays "logged in" on the client but
 * every API call returns 401 — confusing UX. We instead sign out and let
 * `proxy.ts` redirect them to the Keycloak login page cleanly.
 */
export function SessionErrorWatcher() {
  const { data: session } = useSession();
  const error = (session as { error?: string } | null)?.error;

  useEffect(() => {
    if (error === 'RefreshAccessTokenError') {
      signOut({ callbackUrl: '/api/signin' });
    }
  }, [error]);

  return null;
}
