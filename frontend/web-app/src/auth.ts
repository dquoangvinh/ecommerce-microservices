import NextAuth from 'next-auth';
import authConfig from './auth.config';
import { extractRolesFromToken } from './lib/jwt';

/**
 * NextAuth.js configuration — Keycloak-only authentication.
 *
 * All users (customers + admins) authenticate via Keycloak OAuth2
 * Authorization Code Flow with PKCE (RFC 9700 compliant).
 *
 * Token refresh is handled directly with Keycloak's token endpoint.
 */

/**
 * Refresh an access token using Keycloak's token endpoint.
 * @see https://www.keycloak.org/docs/latest/securing_apps/index.html#token-endpoint
 */
async function refreshKeycloakToken(token: {
  refreshToken?: string;
  accessToken?: string;
  accessTokenExpires?: number;
  error?: string;
  [key: string]: unknown;
}) {
  try {
    // Token refresh is a SERVER-side back-channel call → use the INTERNAL
    // issuer (reachable from inside the Docker container). On the host this
    // env is unset and it falls back to the same public URL as before.
    const keycloakUrl = process.env.KEYCLOAK_INTERNAL_ISSUER ||
      process.env.AUTH_KEYCLOAK_ISSUER ||
      `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;
    const clientId = process.env.AUTH_KEYCLOAK_ID || process.env.KEYCLOAK_CLIENT_ID;
    const clientSecret = process.env.AUTH_KEYCLOAK_SECRET || process.env.KEYCLOAK_CLIENT_SECRET;

    if (!token.refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await fetch(`${keycloakUrl}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId || '',
        client_secret: clientSecret || '',
        refresh_token: token.refreshToken,
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      console.error('Failed to refresh token:', refreshedTokens);
      throw new Error(refreshedTokens.error_description || 'Failed to refresh token');
    }

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      accessTokenExpires: Date.now() + (refreshedTokens.expires_in * 1000),
      error: undefined,
    };
  } catch (error) {
    console.error('Error refreshing access token:', error);
    return {
      ...token,
      error: 'RefreshAccessTokenError',
    };
  }
}

/**
 * Ensure a local profile exists in user-service for this Keycloak user.
 * Called on first sign-in via the API Gateway. Idempotent (upsert).
 */
async function ensureUserProfile(accessToken: string): Promise<void> {
  try {
    const gatewayUrl = process.env.INTERNAL_API_URL || 'http://localhost:8080';
    const response = await fetch(`${gatewayUrl}/api/v1/users/ensure-profile`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) {
      console.error('Failed to ensure user profile:', response.status, await response.text());
    }
  } catch (error) {
    // Non-blocking: profile sync failure should not prevent login
    console.error('Error ensuring user profile:', error);
  }
}

/**
 * Safely extract roles from Keycloak access token.
 * Uses proper JWT decoding (jose library) — does NOT verify signature.
 * Token verification is handled by Keycloak as the OAuth provider.
 */
function safeExtractRoles(accessToken: string | undefined): string[] {
  if (!accessToken) return [];
  try {
    return extractRolesFromToken(accessToken, process.env.AUTH_KEYCLOAK_ID);
  } catch (error) {
    console.error('Failed to extract roles from token:', error);
    return [];
  }
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt' },
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, account }) {
      // Initial sign in — store Keycloak tokens + ensure local profile
      if (account && user) {
        const roles = safeExtractRoles(account.access_token);

        // Ensure local profile exists in user-service (idempotent)
        if (account.access_token) {
          await ensureUserProfile(account.access_token);
        }

        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          idToken: account.id_token,
          accessTokenExpires: account.expires_at ? account.expires_at * 1000 : 0,
          roles,
          provider: account.provider,
          user: {
            // Use providerAccountId (Keycloak 'sub' claim) — guaranteed to match
            // the JWT sub that backend services validate against.
            // NextAuth's user.id may differ from the provider's sub claim.
            id: account.providerAccountId || user.id,
            email: user.email,
            name: user.name,
            image: user.image,
          },
        };
      }

      // If token already has an error (previous refresh failed), don't retry
      if (token.error) {
        return token;
      }

      // Return previous token if not expired yet (with 60s buffer)
      const tokenExpiresAt = token.accessTokenExpires as number;
      if (tokenExpiresAt && Date.now() < tokenExpiresAt - 60000) {
        return token;
      }

      // Access token expired — refresh via Keycloak
      console.log('Token expired, refreshing via Keycloak...');
      const refreshedToken = await refreshKeycloakToken(token as {
        refreshToken?: string;
        accessToken?: string;
        accessTokenExpires?: number;
        [key: string]: unknown;
      });

      if (!refreshedToken.error) {
        const roles = safeExtractRoles(refreshedToken.accessToken as string);
        return { ...refreshedToken, roles };
      }
      return refreshedToken;
    },
    async session({ session, token }) {
      if (token) {
        const tokenUser = token.user as { id?: string; email?: string; name?: string; image?: string } | undefined;

        session.user = {
          ...session.user,
          id: tokenUser?.id || token.sub || '',
          email: tokenUser?.email || session.user.email,
          name: tokenUser?.name || session.user.name,
          image: tokenUser?.image || session.user.image,
        };
        session.accessToken = token.accessToken as string;
        session.idToken = token.idToken as string;
        session.roles = (token.roles as string[]) || [];
        session.provider = token.provider as string;

        if (token.error) {
          session.error = token.error as string;
        }
      }
      return session;
    },
  },
});

// Session type augmentation is in src/types/next-auth.d.ts
