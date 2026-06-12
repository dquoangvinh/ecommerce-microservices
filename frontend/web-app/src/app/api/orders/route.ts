import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

const API_URL =
  process.env.ORDER_SERVICE_API_URL ||
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://api-gateway:8080';

/**
 * GET /api/orders - Get current user's orders
 * Proxies to backend: GET /api/v1/orders
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: { message: 'Chưa đăng nhập', code: 'UNAUTHORIZED' },
        },
        { status: 401 }
      );
    }

    // Forward query params (page, size, etc.)
    const { searchParams } = new URL(request.url);
    const queryString = searchParams.toString();
    const url = queryString
      ? `${API_URL}/api/v1/orders?${queryString}`
      : `${API_URL}/api/v1/orders`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: data.message || 'Không thể tải danh sách đơn hàng',
            code: data.code || 'FETCH_FAILED',
          },
        },
        { status: response.status }
      );
    }

    return NextResponse.json({
      success: true,
      data: data.data || data,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          message: 'Lỗi hệ thống. Vui lòng thử lại sau.',
          code: 'INTERNAL_ERROR',
        },
      },
      { status: 500 }
    );
  }
}
