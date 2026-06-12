'use server';

import { signOut, auth } from '@/auth';

/**
 * Federated logout — clears all 3 session layers:
 * 1. NextAuth session cookie (via signOut)
 * 2. Keycloak SSO browser session (via end_session_endpoint redirect)
 * 3. Keycloak refresh token (invalidated when SSO session ends)
 *
 * @param callbackUrl Where to redirect after Keycloak logout (default: '/')
 * @returns Keycloak logout URL for client-side redirect via window.location.href
 */
export async function federatedLogout(callbackUrl = '/'): Promise<string> {
  const session = await auth();
  const idToken = session?.idToken;

  // Clear NextAuth session (no browser redirect)
  await signOut({ redirect: false });

  // Build Keycloak end_session_endpoint URL
  const keycloakIssuer = process.env.AUTH_KEYCLOAK_ISSUER ||
    `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;

  const appUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const postLogoutRedirectUri = `${appUrl}${callbackUrl}`;

  // If we have id_token, Keycloak does a silent redirect (no confirmation page)
  if (idToken) {
    const params = new URLSearchParams({
      id_token_hint: idToken,
      post_logout_redirect_uri: postLogoutRedirectUri,
    });
    return `${keycloakIssuer}/protocol/openid-connect/logout?${params.toString()}`;
  }

  // Fallback: redirect to Keycloak logout without id_token_hint
  // (Keycloak may show a confirmation page)
  const params = new URLSearchParams({
    client_id: process.env.AUTH_KEYCLOAK_ID || process.env.KEYCLOAK_CLIENT_ID || '',
    post_logout_redirect_uri: postLogoutRedirectUri,
  });
  return `${keycloakIssuer}/protocol/openid-connect/logout?${params.toString()}`;
}
