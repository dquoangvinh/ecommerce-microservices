/**
 * Centralized Error Handling Utility
 *
 * Provides user-friendly, detailed error messages based on error codes,
 * HTTP status codes, and error types.
 */

// ============================================================================
// Types
// ============================================================================

export type ErrorCategory =
  | 'auth'
  | 'validation'
  | 'network'
  | 'server'
  | 'notFound'
  | 'permission'
  | 'rateLimit'
  | 'unknown';

export interface ErrorInfo {
  /** User-friendly error message */
  message: string;
  /** Detailed description (optional) */
  description?: string;
  /** Suggested action for user */
  suggestion?: string;
  /** Error category for UI handling */
  category: ErrorCategory;
  /** Whether the error is recoverable */
  recoverable: boolean;
}

export interface ApiError {
  success: false;
  error?: {
    message?: string;
    code?: string;
  };
  message?: string;
  code?: string;
}

// ============================================================================
// Error Code Mappings
// ============================================================================

/**
 * Backend error codes to user-friendly messages
 */
const ERROR_CODE_MESSAGES: Record<string, ErrorInfo> = {
  // Authentication errors
  UNAUTHORIZED: {
    message: 'Chưa đăng nhập',
    description: 'Bạn cần đăng nhập để thực hiện thao tác này.',
    suggestion: 'Vui lòng đăng nhập và thử lại.',
    category: 'auth',
    recoverable: true,
  },
  INVALID_CREDENTIALS: {
    message: 'Thông tin đăng nhập không đúng',
    description: 'Email hoặc mật khẩu không chính xác.',
    suggestion: 'Vui lòng kiểm tra lại thông tin đăng nhập.',
    category: 'auth',
    recoverable: true,
  },
  TOKEN_EXPIRED: {
    message: 'Phiên đăng nhập đã hết hạn',
    description: 'Phiên làm việc của bạn đã hết hạn.',
    suggestion: 'Vui lòng đăng nhập lại.',
    category: 'auth',
    recoverable: true,
  },
  INVALID_TOKEN: {
    message: 'Token không hợp lệ',
    description: 'Xác thực không thành công.',
    suggestion: 'Vui lòng đăng nhập lại.',
    category: 'auth',
    recoverable: true,
  },
  ACCOUNT_LOCKED: {
    message: 'Tài khoản bị khóa',
    description: 'Tài khoản của bạn đã bị khóa tạm thời do quá nhiều lần đăng nhập thất bại.',
    suggestion: 'Vui lòng thử lại sau 15 phút hoặc liên hệ hỗ trợ.',
    category: 'auth',
    recoverable: true,
  },
  ACCOUNT_DISABLED: {
    message: 'Tài khoản bị vô hiệu hóa',
    description: 'Tài khoản của bạn đã bị vô hiệu hóa.',
    suggestion: 'Vui lòng liên hệ bộ phận hỗ trợ.',
    category: 'auth',
    recoverable: false,
  },

  // Validation errors
  VALIDATION_ERROR: {
    message: 'Dữ liệu không hợp lệ',
    description: 'Một số thông tin bạn nhập không đúng định dạng.',
    suggestion: 'Vui lòng kiểm tra lại các trường đã nhập.',
    category: 'validation',
    recoverable: true,
  },
  NO_FIELDS: {
    message: 'Thiếu thông tin',
    description: 'Vui lòng cung cấp ít nhất một trường để cập nhật.',
    suggestion: 'Điền thông tin vào form và thử lại.',
    category: 'validation',
    recoverable: true,
  },
  INVALID_EMAIL: {
    message: 'Email không hợp lệ',
    description: 'Địa chỉ email không đúng định dạng.',
    suggestion: 'Vui lòng nhập email hợp lệ (vd: example@email.com).',
    category: 'validation',
    recoverable: true,
  },
  WEAK_PASSWORD: {
    message: 'Mật khẩu quá yếu',
    description: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường và số.',
    suggestion: 'Vui lòng chọn mật khẩu mạnh hơn.',
    category: 'validation',
    recoverable: true,
  },
  EMAIL_EXISTS: {
    message: 'Email đã được sử dụng',
    description: 'Đã có tài khoản được đăng ký với email này.',
    suggestion: 'Vui lòng sử dụng email khác hoặc đăng nhập.',
    category: 'validation',
    recoverable: true,
  },
  USERNAME_EXISTS: {
    message: 'Tên người dùng đã tồn tại',
    description: 'Tên người dùng này đã được sử dụng.',
    suggestion: 'Vui lòng chọn tên người dùng khác.',
    category: 'validation',
    recoverable: true,
  },

  // Resource errors
  NOT_FOUND: {
    message: 'Không tìm thấy',
    description: 'Tài nguyên bạn yêu cầu không tồn tại.',
    suggestion: 'Vui lòng kiểm tra lại đường dẫn.',
    category: 'notFound',
    recoverable: true,
  },
  USER_NOT_FOUND: {
    message: 'Không tìm thấy người dùng',
    description: 'Người dùng không tồn tại trong hệ thống.',
    category: 'notFound',
    recoverable: false,
  },
  PRODUCT_NOT_FOUND: {
    message: 'Không tìm thấy sản phẩm',
    description: 'Sản phẩm này không tồn tại hoặc đã bị xóa.',
    suggestion: 'Vui lòng quay lại trang sản phẩm.',
    category: 'notFound',
    recoverable: true,
  },
  ORDER_NOT_FOUND: {
    message: 'Không tìm thấy đơn hàng',
    description: 'Đơn hàng này không tồn tại.',
    category: 'notFound',
    recoverable: false,
  },

  // Permission errors
  FORBIDDEN: {
    message: 'Không có quyền truy cập',
    description: 'Bạn không có quyền thực hiện thao tác này.',
    suggestion: 'Vui lòng liên hệ quản trị viên nếu bạn cần quyền truy cập.',
    category: 'permission',
    recoverable: false,
  },
  INSUFFICIENT_PERMISSIONS: {
    message: 'Không đủ quyền hạn',
    description: 'Tài khoản của bạn không có quyền thực hiện thao tác này.',
    category: 'permission',
    recoverable: false,
  },

  // Rate limiting
  RATE_LIMIT_EXCEEDED: {
    message: 'Quá nhiều yêu cầu',
    description: 'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn.',
    suggestion: 'Vui lòng đợi một chút và thử lại.',
    category: 'rateLimit',
    recoverable: true,
  },
  TOO_MANY_REQUESTS: {
    message: 'Quá nhiều yêu cầu',
    description: 'Hệ thống đang quá tải.',
    suggestion: 'Vui lòng thử lại sau vài phút.',
    category: 'rateLimit',
    recoverable: true,
  },

  // Server errors
  INTERNAL_ERROR: {
    message: 'Lỗi hệ thống',
    description: 'Đã xảy ra lỗi không mong muốn.',
    suggestion: 'Vui lòng thử lại sau hoặc liên hệ hỗ trợ.',
    category: 'server',
    recoverable: true,
  },
  SERVICE_UNAVAILABLE: {
    message: 'Dịch vụ tạm thời không khả dụng',
    description: 'Hệ thống đang bảo trì.',
    suggestion: 'Vui lòng thử lại sau vài phút.',
    category: 'server',
    recoverable: true,
  },
  DATABASE_ERROR: {
    message: 'Lỗi cơ sở dữ liệu',
    description: 'Không thể kết nối với cơ sở dữ liệu.',
    suggestion: 'Vui lòng thử lại sau.',
    category: 'server',
    recoverable: true,
  },

  // Business logic errors
  OUT_OF_STOCK: {
    message: 'Sản phẩm hết hàng',
    description: 'Sản phẩm này hiện không còn trong kho.',
    suggestion: 'Vui lòng chọn sản phẩm khác hoặc quay lại sau.',
    category: 'validation',
    recoverable: true,
  },
  INSUFFICIENT_STOCK: {
    message: 'Không đủ hàng',
    description: 'Số lượng sản phẩm trong kho không đủ.',
    suggestion: 'Vui lòng giảm số lượng hoặc chọn sản phẩm khác.',
    category: 'validation',
    recoverable: true,
  },
  CART_EMPTY: {
    message: 'Giỏ hàng trống',
    description: 'Bạn chưa có sản phẩm nào trong giỏ hàng.',
    suggestion: 'Vui lòng thêm sản phẩm trước khi thanh toán.',
    category: 'validation',
    recoverable: true,
  },
  PAYMENT_FAILED: {
    message: 'Thanh toán thất bại',
    description: 'Không thể xử lý thanh toán của bạn.',
    suggestion: 'Vui lòng kiểm tra thông tin thanh toán và thử lại.',
    category: 'validation',
    recoverable: true,
  },
  ORDER_CANCELLED: {
    message: 'Đơn hàng đã bị hủy',
    description: 'Đơn hàng này đã được hủy và không thể thay đổi.',
    category: 'validation',
    recoverable: false,
  },
};

/**
 * HTTP status code to error info
 */
const HTTP_STATUS_MESSAGES: Record<number, ErrorInfo> = {
  400: {
    message: 'Yêu cầu không hợp lệ',
    description: 'Dữ liệu gửi lên không đúng định dạng.',
    category: 'validation',
    recoverable: true,
  },
  401: {
    message: 'Chưa đăng nhập',
    description: 'Bạn cần đăng nhập để thực hiện thao tác này.',
    suggestion: 'Vui lòng đăng nhập và thử lại.',
    category: 'auth',
    recoverable: true,
  },
  403: {
    message: 'Không có quyền truy cập',
    description: 'Bạn không có quyền thực hiện thao tác này.',
    category: 'permission',
    recoverable: false,
  },
  404: {
    message: 'Không tìm thấy',
    description: 'Tài nguyên bạn yêu cầu không tồn tại.',
    category: 'notFound',
    recoverable: true,
  },
  409: {
    message: 'Xung đột dữ liệu',
    description: 'Dữ liệu bạn gửi xung đột với dữ liệu hiện tại.',
    suggestion: 'Vui lòng tải lại trang và thử lại.',
    category: 'validation',
    recoverable: true,
  },
  422: {
    message: 'Dữ liệu không hợp lệ',
    description: 'Không thể xử lý dữ liệu bạn gửi.',
    category: 'validation',
    recoverable: true,
  },
  429: {
    message: 'Quá nhiều yêu cầu',
    description: 'Bạn đã gửi quá nhiều yêu cầu.',
    suggestion: 'Vui lòng đợi một chút và thử lại.',
    category: 'rateLimit',
    recoverable: true,
  },
  500: {
    message: 'Lỗi máy chủ',
    description: 'Đã xảy ra lỗi ở phía máy chủ.',
    suggestion: 'Vui lòng thử lại sau.',
    category: 'server',
    recoverable: true,
  },
  502: {
    message: 'Lỗi cổng kết nối',
    description: 'Máy chủ không phản hồi.',
    suggestion: 'Vui lòng thử lại sau vài phút.',
    category: 'server',
    recoverable: true,
  },
  503: {
    message: 'Dịch vụ tạm thời không khả dụng',
    description: 'Hệ thống đang quá tải hoặc bảo trì.',
    suggestion: 'Vui lòng thử lại sau.',
    category: 'server',
    recoverable: true,
  },
  504: {
    message: 'Hết thời gian chờ',
    description: 'Máy chủ mất quá nhiều thời gian để phản hồi.',
    suggestion: 'Vui lòng thử lại.',
    category: 'server',
    recoverable: true,
  },
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get error info from error code
 */
export function getErrorByCode(code: string): ErrorInfo {
  const info = ERROR_CODE_MESSAGES[code];
  if (info) return info;

  return {
    message: 'Đã xảy ra lỗi',
    description: `Mã lỗi: ${code}`,
    category: 'unknown',
    recoverable: true,
  };
}

/**
 * Get error info from HTTP status code
 */
export function getErrorByStatus(status: number): ErrorInfo {
  const info = HTTP_STATUS_MESSAGES[status];
  if (info) return info;

  if (status >= 400 && status < 500) {
    return {
      message: 'Yêu cầu không hợp lệ',
      description: `Mã trạng thái: ${status}`,
      category: 'validation',
      recoverable: true,
    };
  }

  if (status >= 500) {
    return {
      message: 'Lỗi máy chủ',
      description: `Mã trạng thái: ${status}`,
      suggestion: 'Vui lòng thử lại sau.',
      category: 'server',
      recoverable: true,
    };
  }

  return {
    message: 'Đã xảy ra lỗi',
    category: 'unknown',
    recoverable: true,
  };
}

/**
 * Parse API error response and return user-friendly error info
 */
export function parseApiError(
  error: ApiError | unknown,
  status?: number
): ErrorInfo {
  // Check if it's a structured API error
  if (error && typeof error === 'object' && 'success' in error) {
    const apiError = error as ApiError;
    const code = apiError.error?.code || apiError.code;
    const message = apiError.error?.message || apiError.message;

    // Try to get error by code first
    if (code && ERROR_CODE_MESSAGES[code]) {
      return ERROR_CODE_MESSAGES[code];
    }

    // Return with backend message
    if (message) {
      return {
        message,
        category: 'unknown',
        recoverable: true,
      };
    }
  }

  // Fall back to status code
  if (status) {
    return getErrorByStatus(status);
  }

  // Default error
  return {
    message: 'Đã xảy ra lỗi không xác định',
    suggestion: 'Vui lòng thử lại sau.',
    category: 'unknown',
    recoverable: true,
  };
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) {
    return error.message.includes('fetch') || error.message.includes('network');
  }
  return false;
}

/**
 * Get network error info
 */
export function getNetworkError(): ErrorInfo {
  return {
    message: 'Không thể kết nối mạng',
    description: 'Vui lòng kiểm tra kết nối internet của bạn.',
    suggestion: 'Kiểm tra WiFi/4G và thử lại.',
    category: 'network',
    recoverable: true,
  };
}

/**
 * Handle fetch errors and return appropriate error info
 */
export async function handleFetchError(
  response: Response
): Promise<ErrorInfo> {
  try {
    const data = await response.json();
    return parseApiError(data, response.status);
  } catch {
    return getErrorByStatus(response.status);
  }
}

/**
 * Safe error handler that never throws
 */
export function safeParseError(error: unknown): ErrorInfo {
  if (isNetworkError(error)) {
    return getNetworkError();
  }

  if (error instanceof Error) {
    return {
      message: error.message || 'Đã xảy ra lỗi',
      category: 'unknown',
      recoverable: true,
    };
  }

  return {
    message: 'Đã xảy ra lỗi không xác định',
    category: 'unknown',
    recoverable: true,
  };
}

// ============================================================================
// React Hook Helper
// ============================================================================

/**
 * Format error for toast notification
 */
export function formatErrorForToast(error: ErrorInfo): {
  title: string;
  description?: string;
} {
  return {
    title: error.message,
    description: error.suggestion || error.description,
  };
}
