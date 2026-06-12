import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

const API_URL =
  process.env.ORDER_SERVICE_API_URL ||
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://api-gateway:8080';

/**
 * Resolve an order identifier (either a UUID from the orders list page or a
 * human-friendly orderNumber like {@code ORD-001931} from confirmation emails)
 * to the backend endpoint that accepts that format.
 *
 * <p>The backend exposes two distinct endpoints:
 * <ul>
 *   <li>{@code GET /api/v1/orders/{uuid}} — strict UUID path variable</li>
 *   <li>{@code GET /api/v1/orders/number/{orderNumber}} — string</li>
 * </ul>
 * <p>Frontend users can arrive at {@code /orders/{id}} with either form, so the
 * BFF route normalizes the lookup here to keep pages agnostic of identifier
 * shape.
 */
function resolveOrderLookupUrl(idOrNumber: string): string {
  // OrderNumber format: ORD-XXXXXX (see order-service OrderNumberGenerator)
  if (idOrNumber.startsWith('ORD-')) {
    return `${API_URL}/api/v1/orders/number/${encodeURIComponent(idOrNumber)}`;
  }
  return `${API_URL}/api/v1/orders/${encodeURIComponent(idOrNumber)}`;
}

/**
 * GET /api/orders/[id] - Get a specific order by UUID or orderNumber.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session?.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: { message: 'Chưa đăng nhập', code: 'UNAUTHORIZED' },
        },
        { status: 401 }
      );
    }

    const response = await fetch(resolveOrderLookupUrl(id), {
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
            message: data.message || 'Không thể tải thông tin đơn hàng',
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
    console.error('Error fetching order:', error);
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

/**
 * PATCH /api/orders/[id] - Update order (e.g., cancel order).
 *
 * <p>The backend PATCH endpoint accepts UUID only. When the caller passes an
 * orderNumber (ORD-XXXXXX), we first look up the order by number to obtain
 * the UUID, then issue the PATCH with that UUID.</p>
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session?.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: { message: 'Chưa đăng nhập', code: 'UNAUTHORIZED' },
        },
        { status: 401 }
      );
    }

    // Resolve orderNumber → UUID if needed (backend PATCH accepts UUID only)
    let orderUuid = id;
    if (id.startsWith('ORD-')) {
      const lookupResponse = await fetch(resolveOrderLookupUrl(id), {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      if (!lookupResponse.ok) {
        const lookupData = await lookupResponse.json().catch(() => ({}));
        return NextResponse.json(
          {
            success: false,
            error: {
              message: lookupData.message || 'Không tìm thấy đơn hàng',
              code: 'ORDER_NOT_FOUND',
            },
          },
          { status: lookupResponse.status }
        );
      }
      const lookupData = await lookupResponse.json();
      const order = lookupData.data || lookupData;
      if (!order?.id) {
        return NextResponse.json(
          {
            success: false,
            error: { message: 'Không tìm thấy đơn hàng', code: 'ORDER_NOT_FOUND' },
          },
          { status: 404 }
        );
      }
      orderUuid = order.id;
    }

    const body = await request.json();

    const response = await fetch(`${API_URL}/api/v1/orders/${orderUuid}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: data.message || 'Không thể cập nhật đơn hàng',
            code: data.code || 'UPDATE_FAILED',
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
    console.error('Error updating order:', error);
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
