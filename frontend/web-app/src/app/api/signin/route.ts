import { signIn } from '@/auth';

/**
 * Server-side OAuth sign-in route handler.
 *
 * Single-provider (Keycloak) auto-redirect pattern:
 * Auth.js middleware redirects unauthenticated users here instead of a
 * client-rendered /login page. This handler performs a server-side 302
 * redirect to Keycloak — zero HTML rendered, zero flash.
 *
 * Error recovery: if the OAuth flow fails, Auth.js redirects to
 * pages.error (/login?error=...) where the user sees an error UI.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const callbackUrl = url.searchParams.get('callbackUrl') || '/';

  await signIn('keycloak', { redirectTo: callbackUrl });
}
