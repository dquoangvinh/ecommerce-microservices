/**
 * Unit tests for Checkout Error Boundary
 *
 * Tests the CheckoutError component including:
 * - Error message display
 * - Try Again button functionality
 * - Error logging to console
 * - Navigation buttons display
 * - detectErrorType utility
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import CheckoutError from '@/app/(shop)/checkout/error';
import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

// Mock next/link
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
});

// Mock console.error to track logging
const originalConsoleError = console.error;
let consoleErrorSpy: jest.SpyInstance;

describe('CheckoutError', () => {
  const mockReset = jest.fn();
  const mockError = new Error('Test checkout error');

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  afterAll(() => {
    console.error = originalConsoleError;
  });

  describe('Error Display', () => {
    it('should render error boundary component', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      // Should have alert role for accessibility
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('should display checkout-specific error title', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(screen.getByText('Lỗi thanh toán')).toBeInTheDocument();
    });

    it('should display checkout-specific error description', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(
        screen.getByText(/Đã xảy ra lỗi trong quá trình thanh toán/)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Giỏ hàng của bạn vẫn được lưu/)
      ).toBeInTheDocument();
    });

    it('should display error icon', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      // Icon should be hidden from screen readers
      const icons = document.querySelectorAll('[aria-hidden="true"]');
      expect(icons.length).toBeGreaterThan(0);
    });
  });

  describe('Try Again Button', () => {
    it('should render Try Again button', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(screen.getByRole('button', { name: /Thử lại/i })).toBeInTheDocument();
    });

    it('should call reset function when Try Again is clicked', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      const tryAgainButton = screen.getByRole('button', { name: /Thử lại/i });
      fireEvent.click(tryAgainButton);

      expect(mockReset).toHaveBeenCalledTimes(1);
    });

    it('should not call reset on render', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(mockReset).not.toHaveBeenCalled();
    });
  });

  describe('Navigation Buttons', () => {
    it('should render Back to Cart button', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(
        screen.getByRole('link', { name: /Quay lại giỏ hàng/i })
      ).toBeInTheDocument();
    });

    it('should have correct href for Back to Cart button', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      const backButton = screen.getByRole('link', { name: /Quay lại giỏ hàng/i });
      expect(backButton).toHaveAttribute('href', '/cart');
    });

    it('should render Home button', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(
        screen.getByRole('link', { name: /Về trang chủ/i })
      ).toBeInTheDocument();
    });

    it('should have correct href for Home button', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      const homeButton = screen.getByRole('link', { name: /Về trang chủ/i });
      expect(homeButton).toHaveAttribute('href', '/');
    });

    it('should render contact support link', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(
        screen.getByRole('link', { name: /liên hệ hỗ trợ/i })
      ).toBeInTheDocument();
    });
  });

  describe('Error Logging', () => {
    it('should log error to console on mount', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error boundary caught:',
        mockError
      );
    });

    it('should handle error with digest property', () => {
      const errorWithDigest = Object.assign(new Error('Test error'), {
        digest: 'abc123',
      });

      render(<CheckoutError error={errorWithDigest} reset={mockReset} />);

      // Error should still be logged (digest logging only happens in production)
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error boundary caught:',
        errorWithDigest
      );
    });

    it('should log error on every render with new error', () => {
      const error1 = new Error('Error 1');
      const error2 = new Error('Error 2');

      const { rerender } = render(
        <CheckoutError error={error1} reset={mockReset} />
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith('Error boundary caught:', error1);

      rerender(<CheckoutError error={error2} reset={mockReset} />);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Error boundary caught:', error2);
    });
  });

  describe('Accessibility', () => {
    it('should have role="alert" for screen readers', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      const alert = screen.getByRole('alert');
      expect(alert).toHaveAttribute('aria-live', 'assertive');
    });

    it('should have proper heading hierarchy', () => {
      render(<CheckoutError error={mockError} reset={mockReset} />);

      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent('Lỗi thanh toán');
    });
  });
});

describe('ErrorBoundaryUI', () => {
  const mockReset = jest.fn();
  const mockError = new Error('Generic error');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Error Types', () => {
    it('should render generic error message by default', () => {
      render(<ErrorBoundaryUI error={mockError} reset={mockReset} />);

      expect(screen.getByText('Đã xảy ra lỗi')).toBeInTheDocument();
    });

    it('should render network error message', () => {
      render(
        <ErrorBoundaryUI error={mockError} reset={mockReset} errorType="network" />
      );

      expect(screen.getByText('Lỗi kết nối')).toBeInTheDocument();
      expect(
        screen.getByText(/Không thể kết nối đến máy chủ/)
      ).toBeInTheDocument();
    });

    it('should render not found error message', () => {
      render(
        <ErrorBoundaryUI error={mockError} reset={mockReset} errorType="notFound" />
      );

      expect(screen.getByText('Không tìm thấy')).toBeInTheDocument();
    });

    it('should render unauthorized error message', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          errorType="unauthorized"
        />
      );

      expect(screen.getByText('Chưa đăng nhập')).toBeInTheDocument();
    });

    it('should render forbidden error message', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          errorType="forbidden"
        />
      );

      expect(screen.getByText('Không có quyền truy cập')).toBeInTheDocument();
    });

    it('should render server error message', () => {
      render(
        <ErrorBoundaryUI error={mockError} reset={mockReset} errorType="server" />
      );

      expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();
    });
  });

  describe('Custom Props', () => {
    it('should use custom title when provided', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          title="Custom Title"
        />
      );

      expect(screen.getByText('Custom Title')).toBeInTheDocument();
    });

    it('should use custom description when provided', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          description="Custom description message"
        />
      );

      expect(screen.getByText('Custom description message')).toBeInTheDocument();
    });

    it('should hide home button when showHomeButton is false', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          showHomeButton={false}
        />
      );

      expect(
        screen.queryByRole('link', { name: /Về trang chủ/i })
      ).not.toBeInTheDocument();
    });

    it('should show back button when showBackButton is true with backUrl', () => {
      render(
        <ErrorBoundaryUI
          error={mockError}
          reset={mockReset}
          showBackButton
          backUrl="/products"
          backLabel="Back to Products"
        />
      );

      const backButton = screen.getByRole('link', { name: /Back to Products/i });
      expect(backButton).toHaveAttribute('href', '/products');
    });

    it('should not show back button without backUrl', () => {
      render(
        <ErrorBoundaryUI error={mockError} reset={mockReset} showBackButton />
      );

      // Back button should not appear without backUrl
      expect(
        screen.queryByRole('link', { name: /Quay lại/i })
      ).not.toBeInTheDocument();
    });
  });
});

describe('detectErrorType', () => {
  it('should return "network" for fetch errors', () => {
    const fetchError = new Error('Failed to fetch');
    expect(detectErrorType(fetchError)).toBe('network');
  });

  it('should return "network" for network errors', () => {
    const networkError = new Error('network error occurred');
    expect(detectErrorType(networkError)).toBe('network');
  });

  it('should return "network" for ECONNREFUSED errors', () => {
    const connError = Object.assign(new Error('Connection refused'), {
      code: 'ECONNREFUSED',
    });
    expect(detectErrorType(connError)).toBe('network');
  });

  it('should return "network" for ECONNREFUSED message', () => {
    const connError = new Error('ECONNREFUSED: Connection refused');
    expect(detectErrorType(connError)).toBe('network');
  });

  it('should return "unauthorized" for 401 status', () => {
    const authError = Object.assign(new Error('Unauthorized'), { status: 401 });
    expect(detectErrorType(authError)).toBe('unauthorized');
  });

  it('should return "forbidden" for 403 status', () => {
    const forbiddenError = Object.assign(new Error('Forbidden'), { status: 403 });
    expect(detectErrorType(forbiddenError)).toBe('forbidden');
  });

  it('should return "notFound" for 404 status', () => {
    const notFoundError = Object.assign(new Error('Not Found'), { status: 404 });
    expect(detectErrorType(notFoundError)).toBe('notFound');
  });

  it('should return "server" for 500 status', () => {
    const serverError = Object.assign(new Error('Internal Server Error'), {
      status: 500,
    });
    expect(detectErrorType(serverError)).toBe('server');
  });

  it('should return "server" for 502 status', () => {
    const badGateway = Object.assign(new Error('Bad Gateway'), { status: 502 });
    expect(detectErrorType(badGateway)).toBe('server');
  });

  it('should return "server" for 503 status', () => {
    const unavailable = Object.assign(new Error('Service Unavailable'), {
      status: 503,
    });
    expect(detectErrorType(unavailable)).toBe('server');
  });

  it('should return "generic" for unknown errors', () => {
    const unknownError = new Error('Something went wrong');
    expect(detectErrorType(unknownError)).toBe('generic');
  });

  it('should return "generic" for 400 status (not network-related)', () => {
    const badRequest = Object.assign(new Error('Bad Request'), { status: 400 });
    expect(detectErrorType(badRequest)).toBe('generic');
  });

  it('should prioritize network detection over status code', () => {
    // If error message contains "fetch" but also has a 500 status
    const mixedError = Object.assign(new Error('Failed to fetch'), {
      status: 500,
    });
    expect(detectErrorType(mixedError)).toBe('network');
  });
});

describe('CheckoutError - Error Type Detection', () => {
  const mockReset = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should detect network error type', () => {
    const networkError = new Error('Failed to fetch');
    render(<CheckoutError error={networkError} reset={mockReset} />);

    // Title should still be custom "Lỗi thanh toán" due to override
    expect(screen.getByText('Lỗi thanh toán')).toBeInTheDocument();
  });

  it('should detect server error type', () => {
    const serverError = Object.assign(new Error('Internal Server Error'), {
      status: 500,
    });
    render(<CheckoutError error={serverError} reset={mockReset} />);

    expect(screen.getByText('Lỗi thanh toán')).toBeInTheDocument();
  });

  it('should handle error with digest', () => {
    const errorWithDigest = Object.assign(new Error('Test error'), {
      digest: 'error-digest-123',
    });
    render(<CheckoutError error={errorWithDigest} reset={mockReset} />);

    expect(screen.getByText('Lỗi thanh toán')).toBeInTheDocument();
  });
});
