/**
 * JWT Utilities using jose library for secure token handling.
 *
 * This module provides secure JWT verification and decoding functions.
 * It uses the jose library which is the recommended approach for JWT
 * handling in Next.js and modern JavaScript environments.
 *
 * @see https://github.com/panva/jose
 */

import * as jose from 'jose';

// Cache for JWKS to avoid repeated fetches
let jwksCache: ReturnType<typeof jose.createRemoteJWKSet> | null = null;
let jwksCacheUrl: string | null = null;

/**
 * JWT payload with common claims from user-service and Keycloak.
 */
export interface JwtPayload {
  // Standard claims
  iss?: string; // Issuer
  sub?: string; // Subject (user ID)
  aud?: string | string[]; // Audience
  exp?: number; // Expiration time
  iat?: number; // Issued at
  jti?: string; // JWT ID

  // Common user claims
  email?: string;
  name?: string;
  preferred_username?: string;

  // Keycloak-specific claims
  realm_access?: {
    roles: string[];
  };
  resource_access?: {
    [clientId: string]: {
      roles: string[];
    };
  };

  // Custom claims
  roles?: string[];
  userId?: string;
}

/**
 * Options for JWT verification.
 */
export interface VerifyOptions {
  /** Expected issuer(s) */
  issuer?: string | string[];
  /** Expected audience(s) */
  audience?: string | string[];
  /** Clock tolerance in seconds for exp/nbf validation */
  clockTolerance?: number;
}

/**
 * Result of JWT verification.
 */
export interface VerifyResult {
  payload: JwtPayload;
  protectedHeader: jose.JWTHeaderParameters;
}

/**
 * Get or create a remote JWKS fetcher with caching.
 *
 * @param jwksUrl - URL to fetch JWKS from
 * @returns Remote JWKS function
 */
function getRemoteJWKS(jwksUrl: string): ReturnType<typeof jose.createRemoteJWKSet> {
  // Return cached JWKS if URL matches
  if (jwksCache && jwksCacheUrl === jwksUrl) {
    return jwksCache;
  }

  // Create new JWKS fetcher
  jwksCache = jose.createRemoteJWKSet(new URL(jwksUrl), {
    // Cache JWKS for 10 minutes
    cacheMaxAge: 600000,
    // Retry on failure
    cooldownDuration: 30000,
  });
  jwksCacheUrl = jwksUrl;

  return jwksCache;
}

/**
 * Verify a JWT token using a remote JWKS endpoint.
 *
 * This is the recommended way to verify JWTs from user-service or Keycloak
 * as it automatically fetches and caches the public keys.
 *
 * @param token - JWT token string
 * @param jwksUrl - URL to the JWKS endpoint (e.g., user-service/.well-known/jwks.json)
 * @param options - Verification options
 * @returns Verified payload and header
 * @throws JWTVerificationError if verification fails
 */
export async function verifyJwtWithJWKS(
  token: string,
  jwksUrl: string,
  options: VerifyOptions = {}
): Promise<VerifyResult> {
  const JWKS = getRemoteJWKS(jwksUrl);

  const { payload, protectedHeader } = await jose.jwtVerify(token, JWKS, {
    issuer: options.issuer,
    audience: options.audience,
    clockTolerance: options.clockTolerance ?? 30, // 30 seconds tolerance
  });

  return {
    payload: payload as JwtPayload,
    protectedHeader,
  };
}

/**
 * Verify a JWT token using a public key (SPKI format).
 *
 * Use this when you have the public key available locally.
 *
 * @param token - JWT token string
 * @param publicKey - Public key in SPKI PEM format
 * @param algorithm - Algorithm (RS256, RS384, RS512, ES256, etc.)
 * @param options - Verification options
 * @returns Verified payload and header
 */
export async function verifyJwtWithPublicKey(
  token: string,
  publicKey: string,
  algorithm: string = 'RS256',
  options: VerifyOptions = {}
): Promise<VerifyResult> {
  const key = await jose.importSPKI(publicKey, algorithm);

  const { payload, protectedHeader } = await jose.jwtVerify(token, key, {
    issuer: options.issuer,
    audience: options.audience,
    clockTolerance: options.clockTolerance ?? 30,
  });

  return {
    payload: payload as JwtPayload,
    protectedHeader,
  };
}

/**
 * Decode a JWT token WITHOUT verification.
 *
 * WARNING: This should ONLY be used when you need to read claims
 * from a token that has already been verified elsewhere (e.g., by the backend).
 * Never use this for authentication decisions without verification.
 *
 * @param token - JWT token string
 * @returns Decoded payload (unverified!)
 */
export function decodeJwt(token: string): JwtPayload {
  // jose.decodeJwt only decodes, does NOT verify
  return jose.decodeJwt(token) as JwtPayload;
}

/**
 * Decode the protected header of a JWT token.
 *
 * @param token - JWT token string
 * @returns Decoded header
 */
export function decodeProtectedHeader(token: string): jose.ProtectedHeaderParameters {
  return jose.decodeProtectedHeader(token);
}

/**
 * Check if a JWT token is expired.
 *
 * @param token - JWT token string
 * @param clockTolerance - Tolerance in seconds (default: 0)
 * @returns true if expired, false otherwise
 */
export function isTokenExpired(token: string, clockTolerance: number = 0): boolean {
  try {
    const payload = decodeJwt(token);
    if (!payload.exp) {
      return false; // No expiration claim
    }
    const now = Math.floor(Date.now() / 1000);
    return payload.exp < now - clockTolerance;
  } catch {
    return true; // Invalid token is considered expired
  }
}

/**
 * Extract roles from a JWT token.
 * Supports both user-service format and Keycloak format.
 *
 * NOTE: This decodes WITHOUT verification. The token should already
 * be verified before calling this function.
 *
 * @param token - JWT token string (already verified)
 * @param keycloakClientId - Optional Keycloak client ID for resource_access roles
 * @returns Array of role strings
 */
export function extractRolesFromToken(
  token: string,
  keycloakClientId?: string
): string[] {
  try {
    const payload = decodeJwt(token);
    const roles: string[] = [];

    // Direct roles claim (user-service format)
    if (payload.roles && Array.isArray(payload.roles)) {
      roles.push(...payload.roles);
    }

    // Keycloak realm roles
    if (payload.realm_access?.roles) {
      roles.push(...payload.realm_access.roles);
    }

    // Keycloak client roles
    const clientId = keycloakClientId || process.env.AUTH_KEYCLOAK_ID || 'web-app';
    if (payload.resource_access?.[clientId]?.roles) {
      roles.push(...payload.resource_access[clientId].roles);
    }

    return [...new Set(roles)]; // Remove duplicates
  } catch (error) {
    console.error('Failed to extract roles from token:', error);
    return [];
  }
}

/**
 * Get the token expiration time in milliseconds.
 *
 * @param token - JWT token string
 * @returns Expiration time in milliseconds, or null if no exp claim
 */
export function getTokenExpirationTime(token: string): number | null {
  try {
    const payload = decodeJwt(token);
    if (payload.exp) {
      return payload.exp * 1000; // Convert to milliseconds
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Verify and extract claims from a user-service JWT.
 *
 * @param token - JWT token from user-service
 * @returns Verified payload with roles
 */
export async function verifyUserServiceToken(token: string): Promise<{
  payload: JwtPayload;
  roles: string[];
}> {
  const jwksUrl =
    process.env.USER_SERVICE_JWKS_URL ||
    `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/v1/auth/.well-known/jwks.json`;

  const { payload } = await verifyJwtWithJWKS(token, jwksUrl, {
    issuer: process.env.USER_SERVICE_ISSUER || 'user-service',
  });

  const roles = extractRolesFromToken(token);

  return { payload, roles };
}

/**
 * Verify and extract claims from a Keycloak JWT.
 *
 * @param token - JWT token from Keycloak
 * @returns Verified payload with roles
 */
export async function verifyKeycloakToken(token: string): Promise<{
  payload: JwtPayload;
  roles: string[];
}> {
  const issuerUrl =
    process.env.AUTH_KEYCLOAK_ISSUER ||
    `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;
  const jwksUrl = `${issuerUrl}/protocol/openid-connect/certs`;

  const { payload } = await verifyJwtWithJWKS(token, jwksUrl, {
    issuer: issuerUrl,
  });

  const roles = extractRolesFromToken(token, process.env.AUTH_KEYCLOAK_ID);

  return { payload, roles };
}
