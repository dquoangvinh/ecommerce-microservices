/**
 * Test data fixtures for E2E tests
 */

export const testUser = {
  // Phone login (Firebase test number)
  // In Firebase Auth Emulator, the default code is '123456' per PR #4255
  phone: '+84815156046',
  otp: '123456',
  name: 'Test User',
  // Legacy email (deprecated)
  email: 'test@example.com',
  password: 'Test123!@#',
};

export const testProduct = {
  name: 'Test Product',
  price: 100000, // 100,000 VND
  slug: 'test-product',
};

export const testPayment = {
  vnpay: {
    // VNPay sandbox test card
    cardNumber: '9704198526191432198',
    cardName: 'NGUYEN VAN A',
    issueDate: '07/15',
    otp: '123456',
    // VNPay response codes
    responseCodes: {
      success: '00',
      cancelled: '24',
      insufficientFunds: '51',
      limitExceeded: '65',
      invalidCard: '07',
    },
  },
  bankTransfer: {
    bankCode: '970415', // VietinBank
    accountNumber: '1234567890',
    // Bank info for display
    bankName: 'Vietcombank',
    accountName: 'CONG TY TNHH ECOMMERCE',
  },
  cod: {
    // COD reference format: COD{timestamp}{shortUuid}
    referencePrefix: 'COD',
    // COD fee structure (VND)
    feeStructure: {
      flatFee: 25000, // 25,000 VND flat fee
      percentageFee: 0.01, // 1% of order value
      maxFee: 100000, // Maximum 100,000 VND
      minOrderAmount: 10000, // Minimum 10,000 VND
      maxOrderAmount: 50000000, // Maximum 50,000,000 VND
    },
    // COD status values
    statuses: {
      collected: 'COLLECTED',
      deliveryFailed: 'DELIVERY_FAILED',
      cancelled: 'CANCELLED',
      pending: 'PENDING',
    },
  },
};

/**
 * Bank Transfer callback URL parameters for E2E tests
 * Phase 9: Task 9.1
 */
export const bankTransferCallbackParams = {
  success: {
    status: 'completed',
    transactionId: 'BT1234567890',
    amount: '500000',
    transferCode: 'DH123ABC456',
  },
  successAlternative: {
    status: 'success', // Some banks use 'success' instead of 'completed'
    transactionId: 'BT1234567891',
    amount: '750000',
  },
  pending: {
    status: 'pending',
    transactionId: 'BT1234567892',
    transferCode: 'DH789XYZ012',
    amount: '1000000',
    bankName: 'Vietcombank',
    accountNumber: '1234567890',
    accountName: 'CONG TY TNHH ECOMMERCE',
  },
  failed: {
    status: 'failed',
    transactionId: 'BT1234567893',
  },
  expired: {
    status: 'expired',
    transactionId: 'BT1234567894',
    transferCode: 'DH456DEF789',
  },
};

/**
 * COD test data for E2E tests
 * Phase 9: Task 9.2
 */
export const codTestData = {
  // Sample COD reference codes for testing
  sampleReferences: [
    'COD1706867234ABCD1234',
    'COD1706867235EFGH5678',
    'COD1706867236IJKL9012',
  ],
  // COD fee calculation examples
  feeCalculations: [
    { orderAmount: 100000, expectedFee: 26000 }, // 25000 + 1% of 100000
    { orderAmount: 500000, expectedFee: 30000 }, // 25000 + 1% of 500000
    { orderAmount: 1000000, expectedFee: 35000 }, // 25000 + 1% of 1000000
    { orderAmount: 10000000, expectedFee: 100000 }, // Capped at max fee
  ],
  // COD delivery statuses for webhook testing
  deliveryStatuses: {
    collected: {
      status: 'COLLECTED',
      collectedAmount: '500000',
      collectorId: 'SHIPPER_001',
      source: 'DELIVERY_SYSTEM',
    },
    failed: {
      status: 'DELIVERY_FAILED',
      deliveryNote: 'Khách không có nhà, không liên lạc được',
      source: 'DELIVERY_SYSTEM',
    },
    cancelled: {
      status: 'CANCELLED',
      deliveryNote: 'Khách hủy đơn',
      source: 'DELIVERY_SYSTEM',
    },
  },
};

/**
 * Mock order data for payment status display tests
 * Phase 9: Task 9.3
 */
export const mockOrderData = {
  vnpayCompleted: {
    id: 'order-vnpay-001',
    status: 'CONFIRMED',
    paymentMethod: 'VNPAY',
    paymentStatus: 'COMPLETED',
    totalAmount: 500000,
    transactionId: 'VNP14234567',
    paidAt: '2026-02-02T10:30:00Z',
  },
  bankTransferPending: {
    id: 'order-bank-001',
    status: 'PENDING',
    paymentMethod: 'BANK_TRANSFER',
    paymentStatus: 'PENDING',
    totalAmount: 750000,
    transferCode: 'DH123ABC456',
    bankInfo: {
      bankName: 'Vietcombank',
      accountNumber: '1234567890',
      accountName: 'CONG TY TNHH ECOMMERCE',
    },
  },
  codPending: {
    id: 'order-cod-001',
    status: 'CONFIRMED',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    totalAmount: 350000,
    codReference: 'COD1706867234ABCD1234',
    codFee: 28500, // 25000 + 1% of 350000
  },
  paymentFailed: {
    id: 'order-failed-001',
    status: 'PAYMENT_FAILED',
    paymentMethod: 'VNPAY',
    paymentStatus: 'FAILED',
    totalAmount: 1000000,
    errorCode: '51', // Insufficient funds
    errorMessage: 'Số dư không đủ',
  },
};

/**
 * Payment method labels (Vietnamese)
 * Used for display verification in order detail page
 */
export const paymentMethodLabels = {
  VNPAY: 'VNPay',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  COD: 'Thanh toán khi nhận hàng',
};

/**
 * Payment status labels and colors (Vietnamese)
 * Used for display verification in order detail page
 */
export const paymentStatusConfig = {
  PENDING: {
    label: 'Chờ thanh toán',
    colorClass: 'text-yellow-600',
  },
  PROCESSING: {
    label: 'Đang xử lý',
    colorClass: 'text-blue-600',
  },
  COMPLETED: {
    label: 'Đã thanh toán',
    colorClass: 'text-green-600',
  },
  FAILED: {
    label: 'Thanh toán thất bại',
    colorClass: 'text-red-600',
  },
  REFUNDED: {
    label: 'Đã hoàn tiền',
    colorClass: 'text-purple-600',
  },
  CANCELLED: {
    label: 'Đã hủy',
    colorClass: 'text-gray-600',
  },
};

export const testAddresses = {
  shipping: {
    fullName: 'Nguyen Van A',
    phone: '0901234567',
    address: '123 Nguyen Hue',
    ward: 'Ben Nghe',
    district: 'Quan 1',
    city: 'Ho Chi Minh',
  },
};
