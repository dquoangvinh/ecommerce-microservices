import { NextResponse } from 'next/server';
import { env, isProduction } from '@/env';

/**
 * Health check types
 */
type HealthStatus = 'UP' | 'DOWN' | 'DEGRADED';

interface DependencyCheck {
  name: string;
  status: HealthStatus;
  responseTime?: number;
  error?: string;
}

interface HealthResponse {
  status: HealthStatus;
  timestamp: string;
  service: string;
  version: string;
  environment: string;
  uptime: number;
  dependencies?: DependencyCheck[];
}

/**
 * Check API Gateway health
 */
async function checkApiGateway(): Promise<DependencyCheck> {
  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${env.NEXT_PUBLIC_API_URL}/actuator/health`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    clearTimeout(timeoutId);

    return {
      name: 'api-gateway',
      status: response.ok ? 'UP' : 'DOWN',
      responseTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      name: 'api-gateway',
      status: 'DOWN',
      responseTime: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Check User Service health (if configured)
 */
async function checkUserService(): Promise<DependencyCheck | null> {
  if (!env.USER_SERVICE_API_URL) return null;

  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${env.USER_SERVICE_API_URL}/actuator/health`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    clearTimeout(timeoutId);

    return {
      name: 'user-service',
      status: response.ok ? 'UP' : 'DOWN',
      responseTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      name: 'user-service',
      status: 'DOWN',
      responseTime: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// Track server start time for uptime calculation
const serverStartTime = Date.now();

/**
 * Liveness probe - simple check that the app is running
 * Used by container orchestrator to determine if container should be restarted
 *
 * GET /api/health?type=liveness
 */
function handleLivenessProbe(): NextResponse<{ status: 'UP' }> {
  return NextResponse.json({ status: 'UP' }, { status: 200 });
}

/**
 * Readiness probe - check that the app can handle requests
 * Used by container orchestrator to determine if container should receive traffic
 *
 * GET /api/health?type=readiness
 */
async function handleReadinessProbe(): Promise<NextResponse> {
  // For readiness, we check if we can reach the API gateway
  const apiCheck = await checkApiGateway();

  if (apiCheck.status === 'DOWN') {
    return NextResponse.json(
      {
        status: 'DOWN',
        reason: 'API Gateway not reachable',
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ status: 'UP' }, { status: 200 });
}

/**
 * Full health check with all dependencies
 *
 * GET /api/health
 */
async function handleFullHealthCheck(): Promise<NextResponse<HealthResponse>> {
  const checks: DependencyCheck[] = [];

  // Run dependency checks in parallel
  const [apiCheck, userServiceCheck] = await Promise.all([
    checkApiGateway(),
    checkUserService(),
  ]);

  checks.push(apiCheck);
  if (userServiceCheck) checks.push(userServiceCheck);

  // Determine overall status
  const hasDown = checks.some((c) => c.status === 'DOWN');
  const hasDegraded = checks.some((c) => c.status === 'DEGRADED');

  let overallStatus: HealthStatus = 'UP';
  if (hasDown) overallStatus = 'DOWN';
  else if (hasDegraded) overallStatus = 'DEGRADED';

  const response: HealthResponse = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    service: 'web-app',
    version: process.env.npm_package_version || '1.0.0',
    environment: env.NODE_ENV,
    uptime: Math.floor((Date.now() - serverStartTime) / 1000),
    // Only include dependency details in non-production or when there are issues
    ...(!isProduction || overallStatus !== 'UP' ? { dependencies: checks } : {}),
  };

  return NextResponse.json(response, {
    status: overallStatus === 'DOWN' ? 503 : 200,
  });
}

/**
 * Health check endpoint
 *
 * Supports three modes:
 * - GET /api/health - Full health check with dependency status
 * - GET /api/health?type=liveness - Liveness probe (simple)
 * - GET /api/health?type=readiness - Readiness probe (with API check)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');

  switch (type) {
    case 'liveness':
      return handleLivenessProbe();
    case 'readiness':
      return handleReadinessProbe();
    default:
      return handleFullHealthCheck();
  }
}
