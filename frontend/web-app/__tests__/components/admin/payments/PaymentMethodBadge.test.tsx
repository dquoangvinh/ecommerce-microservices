/**
 * Unit tests for PaymentMethodBadge component
 *
 * Tests payment method labels, icons, and color coding.
 * Extracted from E2E tests per Testing Pyramid principle.
 *
 * See: docs/E2E_TESTING_ROADMAP.md - Phase 4
 */

import { render, screen } from '@testing-library/react';
import { PaymentMethodBadge } from '@/components/admin/payments/payment-method-badge';
import type { PaymentMethod } from '@/types';

describe('PaymentMethodBadge', () => {
  describe('renders correct labels', () => {
    const methodLabels: Array<{ method: PaymentMethod; expectedLabel: string }> = [
      { method: 'VNPAY', expectedLabel: 'VNPay' },
      { method: 'BANK_TRANSFER', expectedLabel: 'Chuyển khoản (VietQR)' },
      { method: 'COD', expectedLabel: 'Thanh toán khi nhận hàng' },
    ];

    test.each(methodLabels)(
      'should render "$expectedLabel" for method $method',
      ({ method, expectedLabel }) => {
        render(<PaymentMethodBadge method={method} />);
        expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      }
    );
  });

  describe('applies correct color classes', () => {
    test('VNPAY should have cyan colors', () => {
      render(<PaymentMethodBadge method="VNPAY" />);
      const badge = screen.getByText('VNPay').closest('[data-slot="badge"]');
      expect(badge).toHaveClass('bg-cyan-50');
      expect(badge).toHaveClass('text-cyan-700');
    });

    test('BANK_TRANSFER should have green colors', () => {
      render(<PaymentMethodBadge method="BANK_TRANSFER" />);
      const badge = screen.getByText('Chuyển khoản (VietQR)').closest('[data-slot="badge"]');
      expect(badge).toHaveClass('bg-green-50');
      expect(badge).toHaveClass('text-green-700');
    });

    test('COD should have amber colors', () => {
      render(<PaymentMethodBadge method="COD" />);
      const badge = screen.getByText('Thanh toán khi nhận hàng').closest('[data-slot="badge"]');
      expect(badge).toHaveClass('bg-amber-50');
      expect(badge).toHaveClass('text-amber-700');
    });
  });

  describe('renders icons by default', () => {
    test('should render icon for VNPAY', () => {
      render(<PaymentMethodBadge method="VNPAY" />);
      // Icon is rendered as SVG inside the badge
      const badge = screen.getByText('VNPay').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
      expect(icon).toHaveClass('h-3', 'w-3');
    });

    test('should render icon for BANK_TRANSFER', () => {
      render(<PaymentMethodBadge method="BANK_TRANSFER" />);
      const badge = screen.getByText('Chuyển khoản (VietQR)').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });

    test('should render icon for COD', () => {
      render(<PaymentMethodBadge method="COD" />);
      const badge = screen.getByText('Thanh toán khi nhận hàng').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('showIcon prop', () => {
    test('should hide icon when showIcon is false', () => {
      render(<PaymentMethodBadge method="VNPAY" showIcon={false} />);
      const badge = screen.getByText('VNPay').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).not.toBeInTheDocument();
    });

    test('should show icon when showIcon is true', () => {
      render(<PaymentMethodBadge method="VNPAY" showIcon={true} />);
      const badge = screen.getByText('VNPay').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });

    test('should show icon by default (showIcon undefined)', () => {
      render(<PaymentMethodBadge method="COD" />);
      const badge = screen.getByText('Thanh toán khi nhận hàng').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('handles unknown method', () => {
    test('should render method string for unknown method', () => {
      // @ts-expect-error - Testing unknown method handling
      render(<PaymentMethodBadge method="UNKNOWN_METHOD" />);
      expect(screen.getByText('UNKNOWN_METHOD')).toBeInTheDocument();
    });

    test('should still render icon for unknown method (fallback to Banknote)', () => {
      // @ts-expect-error - Testing unknown method handling
      render(<PaymentMethodBadge method="UNKNOWN_METHOD" />);
      const badge = screen.getByText('UNKNOWN_METHOD').closest('[data-slot="badge"]');
      const icon = badge?.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('accepts custom className', () => {
    test('should apply custom className', () => {
      render(<PaymentMethodBadge method="COD" className="custom-class" />);
      const badge = screen.getByText('Thanh toán khi nhận hàng').closest('[data-slot="badge"]');
      expect(badge).toHaveClass('custom-class');
    });

    test('should merge custom className with default classes', () => {
      render(<PaymentMethodBadge method="VNPAY" className="my-custom-class" />);
      const badge = screen.getByText('VNPay').closest('[data-slot="badge"]');
      expect(badge).toHaveClass('my-custom-class');
      expect(badge).toHaveClass('bg-cyan-50');
      expect(badge).toHaveClass('gap-1.5');
    });
  });
});
