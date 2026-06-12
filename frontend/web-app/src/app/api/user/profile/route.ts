import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://api-gateway:8080';

/**
 * GET /api/user/profile - Get current user profile
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return NextResponse.json(
        { success: false, message: 'Not authenticated' },
        { status: 401 }
      );
    }

    const response = await fetch(`${API_URL}/api/v1/users/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: data.message || 'Failed to fetch profile' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching profile:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/user/profile - Update current user profile (full replace)
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return NextResponse.json(
        { success: false, message: 'Not authenticated' },
        { status: 401 }
      );
    }

    const body = await request.json();

    const response = await fetch(`${API_URL}/api/v1/users/me`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: data.message || 'Failed to update profile' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/user/profile - Partially update current user profile
 */
export async function PATCH(request: NextRequest) {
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

    const body = await request.json();

    // Validate that at least one field is provided
    const hasField = body.firstName || body.lastName || body.phone || body.nickname || body.dateOfBirth || body.gender;
    if (!hasField) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: 'Vui lòng cung cấp ít nhất một trường để cập nhật',
            code: 'NO_FIELDS',
          },
        },
        { status: 400 }
      );
    }

    const response = await fetch(`${API_URL}/api/v1/users/me`, {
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
            message: data.message || 'Không thể cập nhật hồ sơ',
            code: data.code || 'UPDATE_FAILED',
          },
        },
        { status: response.status }
      );
    }

    return NextResponse.json({
      success: true,
      data: data.data || data,
      message: 'Hồ sơ đã được cập nhật thành công',
    });
  } catch (error) {
    console.error('Error updating profile:', error);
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
