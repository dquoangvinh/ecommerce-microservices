/**
 * MSW handlers for Orders API
 *
 * These handlers mock the order-service API endpoints.
 * Used with Next.js testProxy for E2E tests.
 *
 * API Base URL: http://localhost:8080/api/v1/orders
 */

import { http, HttpResponse } from 'msw';
import { mockProducts } from './products';

// API base URL
const API_BASE = 'http://localhost:8080';

/**
 * Mock order data
 */
export const mockOrders = [
  {
    id: 'order-001',
    orderNumber: 'ORD-2026020301',
    status: 'CONFIRMED',
    paymentMethod: 'VNPAY',
    paymentStatus: 'COMPLETED',
    totalAmount: 45000000,
    shippingFee: 0,
    grandTotal: 45000000,
    items: [
      {
        id: 'item-001',
        product: mockProducts[0],
        quantity: 1,
        price: 45000000,
      },
    ],
    shippingAddress: {
      fullName: 'Nguyen Van A',
      phone: '0901234567',
      address: '123 Nguyen Hue, Ben Nghe, Quan 1, Ho Chi Minh',
    },
    transactionId: 'VNP14234567',
    paidAt: '2026-02-02T10:30:00Z',
    createdAt: '2026-02-02T10:00:00Z',
    updatedAt: '2026-02-02T10:30:00Z',
  },
  {
    id: 'order-002',
    orderNumber: 'ORD-2026020302',
    status: 'PENDING',
    paymentMethod: 'BANK_TRANSFER',
    paymentStatus: 'PENDING',
    totalAmount: 34990000,
    shippingFee: 30000,
    grandTotal: 35020000,
    items: [
      {
        id: 'item-002',
        product: mockProducts[1],
        quantity: 1,
        price: 34990000,
      },
    ],
    shippingAddress: {
      fullName: 'Nguyen Van A',
      phone: '0901234567',
      address: '123 Nguyen Hue, Ben Nghe, Quan 1, Ho Chi Minh',
    },
    transferCode: 'DH123ABC456',
    bankInfo: {
      bankName: 'Vietcombank',
      accountNumber: '1234567890',
      accountName: 'CONG TY TNHH ECOMMERCE',
    },
    createdAt: '2026-02-03T09:00:00Z',
    updatedAt: '2026-02-03T09:00:00Z',
  },
  {
    id: 'order-003',
    orderNumber: 'ORD-2026020303',
    status: 'CONFIRMED',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    totalAmount: 8500000,
    shippingFee: 25000,
    grandTotal: 8525000,
    items: [
      {
        id: 'item-003',
        product: mockProducts[2],
        quantity: 1,
        price: 8500000,
      },
    ],
    shippingAddress: {
      fullName: 'Nguyen Van A',
      phone: '0901234567',
      address: '123 Nguyen Hue, Ben Nghe, Quan 1, Ho Chi Minh',
    },
    codReference: 'COD1706867234ABCD1234',
    codFee: 110250,
    createdAt: '2026-02-03T11:00:00Z',
    updatedAt: '2026-02-03T11:00:00Z',
  },
];

/**
 * Handler: GET /api/v1/orders
 * Get user's orders (paginated)
 */
export const getOrdersHandler = http.get(
  `${API_BASE}/api/v1/orders`,
  ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '0');
    const size = parseInt(url.searchParams.get('size') || '10');
    const status = url.searchParams.get('status');

    let filteredOrders = [...mockOrders];

    if (status) {
      filteredOrders = filteredOrders.filter((o) => o.status === status);
    }

    const start = page * size;
    const end = start + size;
    const content = filteredOrders.slice(start, end);

    return HttpResponse.json({
      success: true,
      data: {
        content,
        totalElements: filteredOrders.length,
        totalPages: Math.ceil(filteredOrders.length / size),
        page,
        size,
      },
    });
  }
);

/**
 * Handler: GET /api/v1/orders/:id
 * Get single order by ID
 */
export const getOrderByIdHandler = http.get(
  `${API_BASE}/api/v1/orders/:id`,
  ({ params }) => {
    const { id } = params;
    const order = mockOrders.find((o) => o.id === id);

    if (!order) {
      return HttpResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    return HttpResponse.json({
      success: true,
      data: order,
    });
  }
);

/**
 * Handler: POST /api/v1/orders
 * Create a new order
 */
export const createOrderHandler = http.post(
  `${API_BASE}/api/v1/orders`,
  async ({ request }) => {
    const body = await request.json() as {
      items: Array<{ productId: string; quantity: number }>;
      shippingAddress: {
        fullName: string;
        phone: string;
        address: string;
      };
      paymentMethod: string;
    };

    const orderId = `order-${Date.now()}`;
    const orderNumber = `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${Math.floor(Math.random() * 100)}`;

    // Calculate totals
    let totalAmount = 0;
    const orderItems = body.items.map((item, index) => {
      const product = mockProducts.find((p) => p.id === item.productId);
      const price = product?.price || 0;
      totalAmount += price * item.quantity;
      return {
        id: `item-${Date.now()}-${index}`,
        product: product || mockProducts[0],
        quantity: item.quantity,
        price,
      };
    });

    const shippingFee = totalAmount >= 500000 ? 0 : 30000;

    const newOrder = {
      id: orderId,
      orderNumber,
      status: 'PENDING',
      paymentMethod: body.paymentMethod,
      paymentStatus: 'PENDING',
      totalAmount,
      shippingFee,
      grandTotal: totalAmount + shippingFee,
      items: orderItems,
      shippingAddress: body.shippingAddress,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return HttpResponse.json(
      {
        success: true,
        message: 'Order created successfully',
        data: newOrder,
      },
      { status: 201 }
    );
  }
);

/**
 * Handler: POST /api/v1/orders/:id/cancel
 * Cancel an order
 */
export const cancelOrderHandler = http.post(
  `${API_BASE}/api/v1/orders/:id/cancel`,
  ({ params }) => {
    const { id } = params;
    const order = mockOrders.find((o) => o.id === id);

    if (!order) {
      return HttpResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    if (order.status !== 'PENDING') {
      return HttpResponse.json(
        { success: false, error: 'Cannot cancel order in current status' },
        { status: 400 }
      );
    }

    return HttpResponse.json({
      success: true,
      message: 'Order cancelled successfully',
      data: {
        ...order,
        status: 'CANCELLED',
        paymentStatus: 'CANCELLED',
        updatedAt: new Date().toISOString(),
      },
    });
  }
);

/**
 * All order handlers combined
 */
export const orderHandlers = [
  getOrdersHandler,
  getOrderByIdHandler,
  createOrderHandler,
  cancelOrderHandler,
];
