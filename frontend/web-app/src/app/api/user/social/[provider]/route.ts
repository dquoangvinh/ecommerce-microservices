import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://api-gateway:8080';

interface RouteParams {
  params: Promise<{ provider: string }>;
}

/**
 * DELETE /api/user/social/[provider]
 * Unlink a social account (GOOGLE)
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return NextResponse.json(
        { success: false, error: { message: 'Unauthorized' } },
        { status: 401 }
      );
    }

    const { provider } = await params;
    const normalizedProvider = provider.toUpperCase();

    if (normalizedProvider !== 'GOOGLE') {
      return NextResponse.json(
        { success: false, error: { message: 'Invalid provider' } },
        { status: 400 }
      );
    }

    const response = await fetch(`${API_URL}/api/v1/users/social/${normalizedProvider}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 204) {
      return NextResponse.json({ success: true });
    }

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      return NextResponse.json(
        { success: false, error: result.error || { message: 'Failed to unlink account' } },
        { status: response.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to unlink social account:', error);
    return NextResponse.json(
      { success: false, error: { message: 'Internal server error' } },
      { status: 500 }
    );
  }
}
