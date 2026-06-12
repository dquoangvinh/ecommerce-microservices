/**
 * Adaptive Error Messages Utility
 *
 * Maps API error codes to user-friendly Vietnamese messages (without diacritics)
 * Provides context-aware messages and suggestions for common errors
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Error context for context-aware messages
 */
export type ErrorContext =
  | 'checkout'
  | 'registration'
  | 'login'
  | 'payment'
  | 'cart'
  | 'address'
  | 'profile'
  | 'order'
  | 'general';

/**
 * Error severity level
 */
export type ErrorSeverity = 'error' | 'warning' | 'info';

/**
 * Error message structure
 */
export interface ErrorMessage {
  /** User-friendly error message */
  message: string;
  /** Short title for the error */
  title?: string;
  /** Suggestion to fix the error */
  suggestion?: string;
  /** Error severity */
  severity: ErrorSeverity;
  /** Whether the error is recoverable */
  recoverable: boolean;
  /** Action button text (optional) */
  actionText?: string;
  /** Action type for handling */
  actionType?: 'retry' | 'redirect' | 'refresh' | 'contact' | 'none';
}

/**
 * Context-specific message overrides
 */
interface ContextOverride {
  message?: string;
  suggestion?: string;
  title?: string;
}

/**
 * Error code definition with context overrides
 */
interface ErrorCodeDefinition {
  default: ErrorMessage;
  contexts?: Partial<Record<ErrorContext, ContextOverride>>;
}

// =============================================================================
// ERROR CODE MAPPINGS (Vietnamese without diacritics)
// =============================================================================

const ERROR_CODES: Record<string, ErrorCodeDefinition> = {
  // -------------------------------------------------------------------------
  // Validation Errors
  // -------------------------------------------------------------------------
  INVALID_EMAIL: {
    default: {
      message: 'Dia chi email khong hop le',
      suggestion: 'Vui long nhap email dung dinh dang (vd: ten@email.com)',
      severity: 'error',
      recoverable: true,
    },
    contexts: {
      registration: {
        message: 'Email khong hop le',
        suggestion: 'Nhap dia chi email chinh xac de nhan thong tin don hang',
      },
      checkout: {
        message: 'Email khong hop le',
        suggestion: 'Chung toi se gui xac nhan don hang qua email nay',
      },
    },
  },

  INVALID_PHONE: {
    default: {
      message: 'So dien thoai khong hop le',
      suggestion: 'Nhap so dien thoai 10-11 so (vd: 0912345678)',
      severity: 'error',
      recoverable: true,
    },
    contexts: {
      checkout: {
        message: 'So dien thoai khong dung',
        suggestion: 'Shipper se lien he so nay de giao hang',
      },
      address: {
        message: 'So dien thoai chua dung dinh dang',
        suggestion: 'Vui long nhap so dien thoai Viet Nam hop le',
      },
    },
  },

  INVALID_ADDRESS: {
    default: {
      message: 'Dia chi khong hop le',
      suggestion: 'Vui long nhap dia chi day du (so nha, duong, phuong/xa)',
      severity: 'error',
      recoverable: true,
    },
    contexts: {
      checkout: {
        message: 'Dia chi giao hang chua day du',
        suggestion: 'Vui long bo sung so nha, ten duong, quan/huyen',
      },
    },
  },

  INVALID_POSTAL_CODE: {
    default: {
      message: 'Ma buu chinh khong hop le',
      suggestion: 'Nhap ma buu chinh 5-6 so',
      severity: 'error',
      recoverable: true,
    },
  },

  REQUIRED_FIELD: {
    default: {
      message: 'Truong nay bat buoc',
      suggestion: 'Vui long dien day du thong tin',
      severity: 'error',
      recoverable: true,
    },
  },

  FIELD_TOO_SHORT: {
    default: {
      message: 'Thong tin qua ngan',
      suggestion: 'Vui long nhap day du hon',
      severity: 'error',
      recoverable: true,
    },
  },

  FIELD_TOO_LONG: {
    default: {
      message: 'Thong tin qua dai',
      suggestion: 'Vui long rut gon lai',
      severity: 'error',
      recoverable: true,
    },
  },

  INVALID_FORMAT: {
    default: {
      message: 'Dinh dang khong dung',
      suggestion: 'Vui long kiem tra lai thong tin da nhap',
      severity: 'error',
      recoverable: true,
    },
  },

  // -------------------------------------------------------------------------
  // Authentication Errors
  // -------------------------------------------------------------------------
  EMAIL_EXISTS: {
    default: {
      message: 'Email nay da duoc su dung',
      title: 'Email da ton tai',
      suggestion: 'Ban co the dang nhap hoac dung email khac',
      severity: 'error',
      recoverable: true,
      actionText: 'Dang nhap',
      actionType: 'redirect',
    },
    contexts: {
      registration: {
        message: 'Email da duoc dang ky',
        suggestion: 'Dang nhap vao tai khoan hien co hoac su dung email khac',
      },
      checkout: {
        message: 'Email da ton tai trong he thong',
        suggestion: 'Dang nhap de tiep tuc thanh toan nhanh hon',
      },
    },
  },

  PHONE_EXISTS: {
    default: {
      message: 'So dien thoai nay da duoc dang ky',
      suggestion: 'Dang nhap hoac su dung so khac',
      severity: 'error',
      recoverable: true,
    },
  },

  INVALID_CREDENTIALS: {
    default: {
      message: 'Email hoac mat khau khong dung',
      suggestion: 'Vui long kiem tra lai thong tin dang nhap',
      severity: 'error',
      recoverable: true,
    },
  },

  ACCOUNT_LOCKED: {
    default: {
      message: 'Tai khoan tam thoi bi khoa',
      title: 'Tai khoan bi khoa',
      suggestion: 'Do dang nhap sai qua nhieu lan. Thu lai sau 15 phut',
      severity: 'error',
      recoverable: true,
      actionText: 'Lien he ho tro',
      actionType: 'contact',
    },
  },

  UNAUTHORIZED: {
    default: {
      message: 'Vui long dang nhap de tiep tuc',
      suggestion: 'Phien lam viec da het han',
      severity: 'warning',
      recoverable: true,
      actionText: 'Dang nhap',
      actionType: 'redirect',
    },
  },

  SESSION_EXPIRED: {
    default: {
      message: 'Phien lam viec da het han',
      suggestion: 'Vui long dang nhap lai',
      severity: 'warning',
      recoverable: true,
      actionText: 'Dang nhap',
      actionType: 'redirect',
    },
  },

  // -------------------------------------------------------------------------
  // Cart & Inventory Errors
  // -------------------------------------------------------------------------
  OUT_OF_STOCK: {
    default: {
      message: 'San pham da het hang',
      title: 'Het hang',
      suggestion: 'San pham nay hien khong con trong kho',
      severity: 'error',
      recoverable: false,
    },
    contexts: {
      checkout: {
        message: 'Mot so san pham trong gio hang da het',
        suggestion: 'Vui long xoa san pham het hang va tiep tuc thanh toan',
      },
      cart: {
        message: 'San pham nay da het hang',
        suggestion: 'Xem cac san pham tuong tu',
      },
    },
  },

  INSUFFICIENT_STOCK: {
    default: {
      message: 'Khong du hang trong kho',
      suggestion: 'Vui long giam so luong hoac lien he ho tro',
      severity: 'warning',
      recoverable: true,
    },
    contexts: {
      checkout: {
        message: 'So luong yeu cau vuot qua ton kho',
        suggestion: 'Giam so luong hoac xoa san pham khoi gio hang',
      },
    },
  },

  CART_EMPTY: {
    default: {
      message: 'Gio hang trong',
      suggestion: 'Them san pham vao gio hang de tiep tuc',
      severity: 'info',
      recoverable: true,
      actionText: 'Tiep tuc mua sam',
      actionType: 'redirect',
    },
  },

  PRODUCT_NOT_FOUND: {
    default: {
      message: 'Khong tim thay san pham',
      suggestion: 'San pham nay co the da bi xoa hoac khong con ban',
      severity: 'error',
      recoverable: false,
    },
  },

  PRODUCT_UNAVAILABLE: {
    default: {
      message: 'San pham khong kha dung',
      suggestion: 'San pham tam thoi khong the dat hang',
      severity: 'warning',
      recoverable: false,
    },
  },

  PRICE_CHANGED: {
    default: {
      message: 'Gia san pham da thay doi',
      title: 'Gia da cap nhat',
      suggestion: 'Gia moi se duoc ap dung khi thanh toan',
      severity: 'warning',
      recoverable: true,
      actionText: 'Xem gia moi',
      actionType: 'refresh',
    },
  },

  QUANTITY_LIMIT_EXCEEDED: {
    default: {
      message: 'Vuot qua gioi han so luong',
      suggestion: 'Toi da 10 san pham cung loai moi don hang',
      severity: 'warning',
      recoverable: true,
    },
  },

  // -------------------------------------------------------------------------
  // Payment Errors
  // -------------------------------------------------------------------------
  PAYMENT_FAILED: {
    default: {
      message: 'Thanh toan khong thanh cong',
      title: 'Thanh toan that bai',
      suggestion: 'Vui long kiem tra thong tin thanh toan va thu lai',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
    contexts: {
      payment: {
        message: 'Khong the xu ly thanh toan',
        suggestion: 'Thu phuong thuc thanh toan khac hoac lien he ngan hang',
      },
    },
  },

  PAYMENT_DECLINED: {
    default: {
      message: 'Giao dich bi tu choi',
      title: 'The bi tu choi',
      suggestion: 'Lien he ngan hang hoac thu the khac',
      severity: 'error',
      recoverable: true,
      actionText: 'Doi phuong thuc thanh toan',
      actionType: 'retry',
    },
  },

  PAYMENT_TIMEOUT: {
    default: {
      message: 'Het thoi gian thanh toan',
      title: 'Qua thoi gian',
      suggestion: 'Phien thanh toan da het han. Vui long thu lai',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  PAYMENT_CANCELLED: {
    default: {
      message: 'Thanh toan da bi huy',
      suggestion: 'Ban da huy giao dich thanh toan',
      severity: 'info',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  INVALID_CARD: {
    default: {
      message: 'Thong tin the khong hop le',
      suggestion: 'Kiem tra lai so the, ngay het han va ma CVV',
      severity: 'error',
      recoverable: true,
    },
  },

  CARD_EXPIRED: {
    default: {
      message: 'The da het han su dung',
      suggestion: 'Vui long su dung the khac',
      severity: 'error',
      recoverable: true,
    },
  },

  INSUFFICIENT_FUNDS: {
    default: {
      message: 'So du khong du',
      title: 'Khong du tien',
      suggestion: 'Kiem tra so du tai khoan hoac dung the khac',
      severity: 'error',
      recoverable: true,
      actionText: 'Doi phuong thuc thanh toan',
      actionType: 'retry',
    },
  },

  PAYMENT_GATEWAY_ERROR: {
    default: {
      message: 'Loi cong thanh toan',
      suggestion: 'He thong thanh toan dang gap su co. Thu lai sau',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  VNPAY_ERROR: {
    default: {
      message: 'Loi thanh toan VNPay',
      suggestion: 'Vui long thu lai hoac chon phuong thuc khac',
      severity: 'error',
      recoverable: true,
    },
  },

  MOMO_ERROR: {
    default: {
      message: 'Loi thanh toan MoMo',
      suggestion: 'Kiem tra ung dung MoMo va thu lai',
      severity: 'error',
      recoverable: true,
    },
  },

  ZALOPAY_ERROR: {
    default: {
      message: 'Loi thanh toan ZaloPay',
      suggestion: 'Kiem tra ung dung ZaloPay va thu lai',
      severity: 'error',
      recoverable: true,
    },
  },

  // -------------------------------------------------------------------------
  // Order Errors
  // -------------------------------------------------------------------------
  ORDER_FAILED: {
    default: {
      message: 'Khong the tao don hang',
      title: 'Dat hang that bai',
      suggestion: 'Vui long thu lai hoac lien he ho tro',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  ORDER_NOT_FOUND: {
    default: {
      message: 'Khong tim thay don hang',
      suggestion: 'Kiem tra lai ma don hang',
      severity: 'error',
      recoverable: false,
    },
  },

  ORDER_CANCELLED: {
    default: {
      message: 'Don hang da bi huy',
      suggestion: 'Don hang nay khong con hieu luc',
      severity: 'info',
      recoverable: false,
    },
  },

  COUPON_INVALID: {
    default: {
      message: 'Ma giam gia khong hop le',
      suggestion: 'Kiem tra lai ma hoac dieu kien ap dung',
      severity: 'warning',
      recoverable: true,
    },
  },

  COUPON_EXPIRED: {
    default: {
      message: 'Ma giam gia da het han',
      suggestion: 'Xem cac khuyen mai khac',
      severity: 'warning',
      recoverable: true,
    },
  },

  COUPON_LIMIT_REACHED: {
    default: {
      message: 'Ma giam gia da het luot su dung',
      suggestion: 'Ma nay da duoc su dung het',
      severity: 'warning',
      recoverable: false,
    },
  },

  // -------------------------------------------------------------------------
  // Network Errors
  // -------------------------------------------------------------------------
  NETWORK_ERROR: {
    default: {
      message: 'Loi ket noi mang',
      title: 'Mat ket noi',
      suggestion: 'Kiem tra ket noi internet va thu lai',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  TIMEOUT: {
    default: {
      message: 'Yeu cau het thoi gian cho',
      suggestion: 'May chu phan hoi qua lau. Thu lai sau',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  SERVICE_UNAVAILABLE: {
    default: {
      message: 'Dich vu tam thoi khong kha dung',
      title: 'Bao tri he thong',
      suggestion: 'Vui long thu lai sau vai phut',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  SERVER_ERROR: {
    default: {
      message: 'Loi may chu',
      suggestion: 'Da xay ra loi. Vui long thu lai sau',
      severity: 'error',
      recoverable: true,
      actionText: 'Thu lai',
      actionType: 'retry',
    },
  },

  // -------------------------------------------------------------------------
  // Rate Limiting
  // -------------------------------------------------------------------------
  RATE_LIMIT_EXCEEDED: {
    default: {
      message: 'Qua nhieu yeu cau',
      suggestion: 'Vui long cho vai giay va thu lai',
      severity: 'warning',
      recoverable: true,
    },
  },

  TOO_MANY_ATTEMPTS: {
    default: {
      message: 'Qua nhieu lan thu',
      suggestion: 'Vui long doi 5 phut truoc khi thu lai',
      severity: 'warning',
      recoverable: true,
    },
  },
};

// =============================================================================
// MAIN FUNCTION
// =============================================================================

/**
 * Get user-friendly error message for an error code
 *
 * @param code - API error code
 * @param context - Context for context-aware messages
 * @returns ErrorMessage object
 *
 * @example
 * ```ts
 * const error = getErrorMessage('INVALID_EMAIL', 'checkout');
 * // Returns:
 * // {
 * //   message: "Email khong hop le",
 * //   suggestion: "Chung toi se gui xac nhan don hang qua email nay",
 * //   severity: "error",
 * //   recoverable: true
 * // }
 * ```
 */
export function getErrorMessage(
  code: string,
  context: ErrorContext = 'general'
): ErrorMessage {
  const definition = ERROR_CODES[code];

  if (!definition) {
    // Unknown error code - return generic message
    return {
      message: 'Da xay ra loi',
      suggestion: 'Vui long thu lai sau',
      severity: 'error',
      recoverable: true,
    };
  }

  const { default: defaultMessage, contexts } = definition;

  // Check for context-specific override
  if (contexts && contexts[context]) {
    const override = contexts[context]!;
    return {
      ...defaultMessage,
      message: override.message || defaultMessage.message,
      suggestion: override.suggestion || defaultMessage.suggestion,
      title: override.title || defaultMessage.title,
    };
  }

  return defaultMessage;
}

/**
 * Get error message with field name interpolation
 *
 * @param code - Error code
 * @param fieldName - Field name to include in message
 * @param context - Error context
 */
export function getFieldErrorMessage(
  code: string,
  fieldName: string,
  context: ErrorContext = 'general'
): ErrorMessage {
  const message = getErrorMessage(code, context);

  // Prepend field name to message
  return {
    ...message,
    message: `${fieldName}: ${message.message}`,
  };
}

/**
 * Get error message from API error response
 *
 * @param error - Error object from API
 * @param context - Error context
 */
export function parseApiErrorMessage(
  error: {
    code?: string;
    message?: string;
    field?: string;
  },
  context: ErrorContext = 'general'
): ErrorMessage {
  if (error.code) {
    const message = getErrorMessage(error.code, context);
    if (error.field) {
      return {
        ...message,
        message: `${error.field}: ${message.message}`,
      };
    }
    return message;
  }

  // Fallback to raw message
  return {
    message: error.message || 'Da xay ra loi khong xac dinh',
    severity: 'error',
    recoverable: true,
  };
}

/**
 * Get all error messages for multiple codes
 */
export function getErrorMessages(
  codes: string[],
  context: ErrorContext = 'general'
): ErrorMessage[] {
  return codes.map((code) => getErrorMessage(code, context));
}

/**
 * Check if an error code is retryable
 */
export function isRetryableError(code: string): boolean {
  const message = getErrorMessage(code);
  return message.recoverable && message.actionType === 'retry';
}

/**
 * Check if an error is a network error
 */
export function isNetworkError(code: string): boolean {
  return ['NETWORK_ERROR', 'TIMEOUT', 'SERVICE_UNAVAILABLE'].includes(code);
}

/**
 * Get HTTP status code for an error code (useful for error tracking)
 */
export function getErrorHttpStatus(code: string): number {
  const statusMap: Record<string, number> = {
    UNAUTHORIZED: 401,
    SESSION_EXPIRED: 401,
    ACCOUNT_LOCKED: 403,
    NOT_FOUND: 404,
    PRODUCT_NOT_FOUND: 404,
    ORDER_NOT_FOUND: 404,
    RATE_LIMIT_EXCEEDED: 429,
    TOO_MANY_ATTEMPTS: 429,
    SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
    TIMEOUT: 504,
  };

  return statusMap[code] || 400;
}

// =============================================================================
// FIELD-SPECIFIC HELPERS
// =============================================================================

/**
 * Common field validation error messages
 */
export const FIELD_ERRORS = {
  email: {
    required: 'Vui long nhap email',
    invalid: 'Email khong dung dinh dang',
    exists: 'Email da duoc su dung',
  },
  phone: {
    required: 'Vui long nhap so dien thoai',
    invalid: 'So dien thoai khong hop le (10-11 so)',
  },
  password: {
    required: 'Vui long nhap mat khau',
    tooShort: 'Mat khau phai co it nhat 8 ky tu',
    weak: 'Mat khau can co chu hoa, chu thuong va so',
    mismatch: 'Mat khau xac nhan khong khop',
  },
  name: {
    required: 'Vui long nhap ho ten',
    tooShort: 'Ho ten qua ngan',
  },
  address: {
    required: 'Vui long nhap dia chi',
    incomplete: 'Dia chi chua day du',
  },
  city: {
    required: 'Vui long chon tinh/thanh pho',
  },
  district: {
    required: 'Vui long chon quan/huyen',
  },
  ward: {
    required: 'Vui long chon phuong/xa',
  },
} as const;

// =============================================================================
// EXPORT ERROR CODES FOR REFERENCE
// =============================================================================

export const ERROR_CODE_LIST = Object.keys(ERROR_CODES);

export type ErrorCode = keyof typeof ERROR_CODES;
