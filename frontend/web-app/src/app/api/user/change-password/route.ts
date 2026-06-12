import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

const API_URL =
  process.env.USER_SERVICE_API_URL ||
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://api-gateway:8080';

/**
 * POST /api/user/change-password - Change user password
 */
export async function POST(request: NextRequest) {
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
    const { currentPassword, newPassword } = body;

    // Validation
    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: 'Mật khẩu hiện tại và mật khẩu mới là bắt buộc',
            code: 'MISSING_FIELDS',
          },
        },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: 'Mật khẩu mới phải có ít nhất 8 ký tự',
            code: 'WEAK_PASSWORD',
          },
        },
        { status: 400 }
      );
    }

    const response = await fetch(`${API_URL}/api/v1/users/me/password`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currentPassword,
        newPassword,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Translate common error messages
      let message = data.message || 'Đổi mật khẩu thất bại';
      if (data.message?.includes('incorrect') || data.message?.includes('wrong')) {
        message = 'Mật khẩu hiện tại không đúng';
      } else if (data.message?.includes('same')) {
        message = 'Mật khẩu mới phải khác mật khẩu hiện tại';
      }

      return NextResponse.json(
        {
          success: false,
          error: { message, code: data.code || 'CHANGE_PASSWORD_FAILED' },
        },
        { status: response.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Mật khẩu đã được đổi thành công',
    });
  } catch (error) {
    console.error('Error changing password:', error);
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
