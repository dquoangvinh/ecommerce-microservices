import type { NextAuthConfig } from 'next-auth';
import Keycloak from 'next-auth/providers/keycloak';

// Edge-compatible configuration (no database adapter)
// All authentication is handled by Keycloak (single identity provider)
//
// Split-URL Keycloak so the app can run BOTH on the host (`npm run dev`) and
// inside Docker without breaking OAuth:
//  - PUBLIC issuer  = the URL the BROWSER uses (must match the id_token `iss`).
//  - INTERNAL issuer = the URL the SERVER (container) uses for back-channel
//    calls (discovery/token/userinfo/jwks).
// On the host both resolve to the same localhost:8180, so behaviour is
// IDENTICAL to before. In Docker, set KEYCLOAK_INTERNAL_ISSUER=
// http://keycloak:8180/realms/ecommerce while KEYCLOAK_PUBLIC_ISSUER stays
// http://localhost:8180/realms/ecommerce. Endpoints are set explicitly (no
// wellKnown) so the public authorization URL is never overwritten by the
// internally-discovered one.
const kcPublicIssuer =
  process.env.AUTH_KEYCLOAK_ISSUER ||
  process.env.KEYCLOAK_PUBLIC_ISSUER ||
  `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;
const kcInternalIssuer = process.env.KEYCLOAK_INTERNAL_ISSUER || kcPublicIssuer;

export default {
  providers: [
    Keycloak({
      clientId: process.env.AUTH_KEYCLOAK_ID || process.env.KEYCLOAK_CLIENT_ID,
      clientSecret: process.env.AUTH_KEYCLOAK_SECRET || process.env.KEYCLOAK_CLIENT_SECRET,
      issuer: kcPublicIssuer,
      authorization: {
        url: `${kcPublicIssuer}/protocol/openid-connect/auth`,
        params: { scope: 'openid email profile' },
      },
      token: `${kcInternalIssuer}/protocol/openid-connect/token`,
      userinfo: `${kcInternalIssuer}/protocol/openid-connect/userinfo`,
      jwks_endpoint: `${kcInternalIssuer}/protocol/openid-connect/certs`,
    }),
  ],
  pages: {
    // Server-side 302 → Keycloak (zero flash, no client rendering)
    signIn: '/api/signin',
    signOut: '/api/signin',
    // Error display page (only renders when ?error= is present)
    error: '/login',
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const pathname = nextUrl.pathname;

      // Admin routes — require login (role check done via session.roles in components)
      if (pathname.startsWith('/admin')) {
        if (isLoggedIn) {
          if (pathname === '/admin/login') {
            return Response.redirect(new URL('/admin/dashboard', nextUrl));
          }
          return true;
        }
        // Not logged in — allow /admin/login, redirect others to SSO
        if (pathname === '/admin/login') return true;
        const signinUrl = new URL('/api/signin', nextUrl);
        signinUrl.searchParams.set('callbackUrl', pathname);
        return Response.redirect(signinUrl);
      }

      // Customer protected routes (require login)
      const protectedPaths = ['/checkout', '/orders', '/profile'];
      if (protectedPaths.some(path => pathname.startsWith(path))) {
        if (isLoggedIn) return true;
        return false; // → pages.signIn = '/api/signin'
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
