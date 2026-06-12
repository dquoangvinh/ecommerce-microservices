import { NextRequest, NextResponse } from 'next/server';

/**
 * API route for newsletter subscription.
 *
 * POST /api/newsletter/subscribe
 * Body: { email }
 *
 * In production, this should:
 * - Store email in database
 * - Send to email marketing service (Mailchimp, SendGrid, etc.)
 * - Send welcome email
 *
 * For now, we validate and log the subscription.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = body;

    // Input validation
    if (!email) {
      return NextResponse.json(
        {
          success: false,
          error: { message: 'Email là bắt buộc', code: 'MISSING_EMAIL' },
        },
        { status: 400 }
      );
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (typeof email !== 'string' || !emailRegex.test(email)) {
      return NextResponse.json(
        {
          success: false,
          error: { message: 'Định dạng email không hợp lệ', code: 'INVALID_EMAIL' },
        },
        { status: 400 }
      );
    }

    // TODO: In production, implement actual subscription logic:
    // 1. Check if email already exists in database
    // 2. Store email in newsletter_subscribers table
    // 3. Send to marketing service (Mailchimp, SendGrid, etc.)
    // 4. Send welcome email
    //
    // Example with notification-service:
    // await fetch(`${API_URL}/api/v1/notifications/newsletter/subscribe`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ email }),
    // });

    // Log subscription for now (development)
    console.log('Newsletter subscription:', { email, timestamp: new Date().toISOString() });

    return NextResponse.json({
      success: true,
      message: 'Đăng ký thành công! Cảm ơn bạn đã theo dõi.',
    });
  } catch (error) {
    console.error('Newsletter subscription error:', error);
    return NextResponse.json(
      {
        success: false,
        error: { message: 'Lỗi hệ thống. Vui lòng thử lại sau.', code: 'INTERNAL_ERROR' },
      },
      { status: 500 }
    );
  }
}
