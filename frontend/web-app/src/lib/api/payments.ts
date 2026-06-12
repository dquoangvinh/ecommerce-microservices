import { api } from './client';
import type {
  ApiResponse,
  PageResponse,
  Payment,
} from '@/types';

// ==================== Types ====================

export interface InitializePaymentRequest {
  orderId: string;
  userId: string;
  amount: number;
  currency?: string;
  method: 'VNPAY' | 'MOMO' | 'BANK_TRANSFER' | 'COD';
  returnUrl?: string;
}

export interface PaymentInitResponse {
  paymentId: string;
  orderId: string;
  transactionId?: string;
  paymentUrl?: string;
  qrCodeUrl?: string;
  expiredAt?: string;
  success: boolean;
  errorCode?: string;
  errorMessage?: string;
  additionalData?: Record<string, string>;
}

// ==================== Payment API ====================

/**
 * Initialize a new payment
 * Returns payment URL for redirect-based payments (VNPay)
 * or QR code URL for bank transfers
 */
export async function initializePayment(
  request: InitializePaymentRequest,
  token?: string
): Promise<PaymentInitResponse> {
  const response = await api.post<ApiResponse<PaymentInitResponse>>(
    '/api/v1/payments',
    request,
    { token }
  );
  return response.data;
}

/**
 * Get all payments (paginated) - Admin only
 */
export async function getAllPayments(
  page = 0,
  size = 20,
  status?: string,
  token?: string
): Promise<PageResponse<Payment>> {
  const params = new URLSearchParams();
  params.append('page', String(page));
  params.append('size', String(size));
  if (status) params.append('status', status);
  const response = await api.get<ApiResponse<PageResponse<Payment>>>(
    `/api/v1/payments?${params.toString()}`,
    { token }
  );
  return response.data;
}

/**
 * Get payment by ID
 */
export async function getPaymentById(id: string, token?: string): Promise<Payment> {
  const response = await api.get<ApiResponse<Payment>>(
    `/api/v1/payments/${id}`,
    { token }
  );
  return response.data;
}

/**
 * Get payment by order ID
 */
export async function getPaymentByOrderId(orderId: string, token?: string): Promise<Payment> {
  const response = await api.get<ApiResponse<Payment>>(
    `/api/v1/payments/order/${orderId}`,
    { token }
  );
  return response.data;
}

// ==================== Exports ====================

export const paymentsApi = {
  initialize: initializePayment,
  getAll: getAllPayments,
  getById: getPaymentById,
  getByOrderId: getPaymentByOrderId,
};
