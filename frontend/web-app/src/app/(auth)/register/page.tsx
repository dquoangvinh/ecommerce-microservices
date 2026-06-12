import { redirect } from 'next/navigation';

/**
 * Register page: redirects to the Keycloak registration endpoint.
 *
 * Since identity management is handled by Keycloak (single IdP),
 * registration is delegated to the built-in Keycloak registration form.
 * This server component constructs the registration URL using server-only
 * env vars and performs a server-side redirect.
 */
export default function RegisterPage() {
  const issuer =
    process.env.AUTH_KEYCLOAK_ISSUER ||
    (process.env.KEYCLOAK_URL && process.env.KEYCLOAK_REALM
      ? `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`
      : 'http://localhost:8180/realms/ecommerce');
  const clientId =
    process.env.AUTH_KEYCLOAK_ID || process.env.KEYCLOAK_CLIENT_ID || '';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const redirectUri = `${appUrl}/api/auth/callback/keycloak`;

  const registrationUrl = new URL(
    `${issuer}/protocol/openid-connect/auth`
  );
  registrationUrl.searchParams.set('client_id', clientId);
  registrationUrl.searchParams.set('response_type', 'code');
  registrationUrl.searchParams.set('scope', 'openid profile email');
  registrationUrl.searchParams.set('redirect_uri', redirectUri);
  registrationUrl.searchParams.set('prompt', 'create');

  redirect(registrationUrl.toString());
}
