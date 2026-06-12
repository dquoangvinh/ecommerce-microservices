import { NextRequest, NextResponse } from 'next/server';

/**
 * Dev-only upload proxy: streams file to S3 presigned URL server-side.
 *
 * Why this exists:
 *   LocalStack S3 has a known, long-standing CORS bug that prevents
 *   browser-based presigned URL uploads (issues #99, #4056, #9780, #11112).
 *   Real AWS S3 handles CORS correctly, so production uses direct
 *   browser-to-S3 presigned URL uploads.
 *
 * Flow:
 *   Browser PUT /api/upload?url=<presignedUrl> (same-origin, no CORS)
 *   → Next.js streams body to presigned URL (server-to-server, no CORS)
 */
export async function PUT(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get('url');
  if (!targetUrl) {
    return NextResponse.json(
      { error: 'Missing url query parameter' },
      { status: 400 }
    );
  }

  const contentType = request.headers.get('content-type') || 'application/octet-stream';

  // Stream the request body directly to S3 — no buffering in memory
  const response = await fetch(targetUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: request.body,
    // @ts-expect-error -- duplex required for streaming request body in Node.js
    duplex: 'half',
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Upload Proxy] S3 error:', response.status, errorText);
    return NextResponse.json(
      { error: 'S3 upload failed', status: response.status },
      { status: response.status }
    );
  }

  return new NextResponse(null, { status: 200 });
}
