/**
 * MSW handlers for Payment API
 *
 * These handlers mock the payment-service API endpoints.
 * Used with Next.js testProxy for E2E tests.
 *
 * API Base URL: http://localhost:8080/api/v1/payments (through gateway)
 * Direct URL: http://localhost:8084/api/v1/payments
 */

import { http, HttpResponse } from 'msw';

// API base URLs
const GATEWAY_BASE = 'http://localhost:8080';
const PAYMENT_SERVICE_BASE = 'http://localhost:8084';

/**
 * Supported payment methods
 */
export const supportedPaymentMethods = ['VNPAY', 'BANK_TRANSFER', 'COD'];

/**
 * Mock payment method details for checkout display
 */
export const paymentMethodDetails = [
  {
    id: 'VNPAY',
    name: 'VNPay',
    description: 'Thanh toán qua VNPay (ATM/Visa/Mastercard)',
    icon: 'credit-card',
    enabled: true,
  },
  {
    id: 'BANK_TRANSFER',
    name: 'Chuyển khoản ngân hàng',
    description: 'Chuyển khoản trực tiếp đến tài khoản công ty',
    icon: 'building-columns',
    enabled: true,
  },
  {
    id: 'COD',
    name: 'Cash on Delivery',
    description: 'Thanh toán khi nhận hàng',
    icon: 'truck',
    enabled: true,
  },
];

/**
 * Handler: GET /api/v1/payments/methods
 * Returns supported payment methods
 */
export const getPaymentMethodsHandler = http.get(
  `${GATEWAY_BASE}/api/v1/payments/methods`,
  () => {
    return HttpResponse.json({
      success: true,
      data: supportedPaymentMethods,
    });
  }
);

/**
 * Handler: GET /api/v1/payments/methods (direct to payment-service)
 */
export const getPaymentMethodsDirectHandler = http.get(
  `${PAYMENT_SERVICE_BASE}/api/v1/payments/methods`,
  () => {
    return HttpResponse.json({
      success: true,
      data: supportedPaymentMethods,
    });
  }
);

/**
 * Handler: POST /api/v1/payments
 * Initialize a payment
 */
export const initializePaymentHandler = http.post(
  `${GATEWAY_BASE}/api/v1/payments`,
  async ({ request }) => {
    const body = await request.json() as {
      orderId: string;
      amount: number;
      method: string;
    };

    const paymentId = `pay-${Date.now()}`;
    const transactionId = `txn-${Date.now()}`;

    // Different responses based on payment method
    if (body.method === 'VNPAY') {
      return HttpResponse.json(
        {
          success: true,
          data: {
            success: true,
            paymentId,
            transactionId,
            paymentUrl: `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=${transactionId}`,
            message: 'Payment initialized. Redirect to VNPay.',
          },
        },
        { status: 201 }
      );
    }

    if (body.method === 'BANK_TRANSFER') {
      const transferCode = `DH${Date.now().toString().slice(-8)}`;
      return HttpResponse.json(
        {
          success: true,
          data: {
            success: true,
            paymentId,
            transactionId,
            transferCode,
            bankInfo: {
              bankName: 'Vietcombank',
              accountNumber: '1234567890',
              accountName: 'CONG TY TNHH ECOMMERCE',
            },
            message: 'Bank transfer payment initialized.',
          },
        },
        { status: 201 }
      );
    }

    if (body.method === 'COD') {
      const codReference = `COD${Date.now()}`;
      return HttpResponse.json(
        {
          success: true,
          data: {
            success: true,
            paymentId,
            transactionId,
            codReference,
            message: 'COD payment initialized. Pay on delivery.',
          },
        },
        { status: 201 }
      );
    }

    return HttpResponse.json(
      { success: false, error: 'Invalid payment method' },
      { status: 400 }
    );
  }
);

/**
 * Handler: GET /api/v1/payments/:id
 * Get payment by ID
 */
export const getPaymentByIdHandler = http.get(
  `${GATEWAY_BASE}/api/v1/payments/:id`,
  ({ params }) => {
    const { id } = params;

    return HttpResponse.json({
      success: true,
      data: {
        id,
        orderId: 'order-001',
        amount: 500000,
        currency: 'VND',
        method: 'COD',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      },
    });
  }
);

/**
 * All payment handlers combined
 */
export const paymentHandlers = [
  getPaymentMethodsHandler,
  getPaymentMethodsDirectHandler,
  initializePaymentHandler,
  getPaymentByIdHandler,
];
