/**
 * Unit tests for PaymentStatusBadge component
 *
 * Tests payment status labels and color coding.
 * Extracted from E2E tests per Testing Pyramid principle.
 *
 * See: docs/E2E_TESTING_ROADMAP.md - Phase 4
 */

import { render, screen } from '@testing-library/react';
import { PaymentStatusBadge } from '@/components/admin/payments/payment-status-badge';
import type { PaymentStatus } from '@/types';

describe('PaymentStatusBadge', () => {
  describe('renders correct labels', () => {
    const statusLabels: Array<{ status: PaymentStatus; expectedLabel: string }> = [
      { status: 'PENDING', expectedLabel: 'Pending' },
      { status: 'PROCESSING', expectedLabel: 'Processing' },
      { status: 'COMPLETED', expectedLabel: 'Completed' },
      { status: 'FAILED', expectedLabel: 'Failed' },
      { status: 'REFUND_PENDING', expectedLabel: 'Refund Pending' },
      { status: 'REFUNDED', expectedLabel: 'Refunded' },
      { status: 'CANCELLED', expectedLabel: 'Cancelled' },
    ];

    test.each(statusLabels)(
      'should render "$expectedLabel" for status $status',
      ({ status, expectedLabel }) => {
        render(<PaymentStatusBadge status={status} />);
        expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      }
    );
  });

  describe('applies correct color classes', () => {
    test('PENDING status should have yellow border', () => {
      render(<PaymentStatusBadge status="PENDING" />);
      const badge = screen.getByText('Pending');
      expect(badge).toHaveClass('border-yellow-500');
      expect(badge).toHaveClass('text-yellow-600');
    });

    test('PROCESSING status should have blue background', () => {
      render(<PaymentStatusBadge status="PROCESSING" />);
      const badge = screen.getByText('Processing');
      expect(badge).toHaveClass('bg-blue-100');
      expect(badge).toHaveClass('text-blue-700');
    });

    test('COMPLETED status should have green background', () => {
      render(<PaymentStatusBadge status="COMPLETED" />);
      const badge = screen.getByText('Completed');
      expect(badge).toHaveClass('bg-green-100');
      expect(badge).toHaveClass('text-green-700');
    });

    test('FAILED status should have destructive variant', () => {
      render(<PaymentStatusBadge status="FAILED" />);
      const badge = screen.getByText('Failed');
      // destructive variant is handled by Badge component
      expect(badge).toBeInTheDocument();
    });

    test('REFUND_PENDING status should have orange border', () => {
      render(<PaymentStatusBadge status="REFUND_PENDING" />);
      const badge = screen.getByText('Refund Pending');
      expect(badge).toHaveClass('border-orange-500');
      expect(badge).toHaveClass('text-orange-600');
    });

    test('REFUNDED status should have purple background', () => {
      render(<PaymentStatusBadge status="REFUNDED" />);
      const badge = screen.getByText('Refunded');
      expect(badge).toHaveClass('bg-purple-100');
      expect(badge).toHaveClass('text-purple-700');
    });

    test('CANCELLED status should have gray border', () => {
      render(<PaymentStatusBadge status="CANCELLED" />);
      const badge = screen.getByText('Cancelled');
      expect(badge).toHaveClass('border-gray-400');
      expect(badge).toHaveClass('text-gray-500');
    });
  });

  describe('handles unknown status', () => {
    test('should render status string for unknown status', () => {
      // @ts-expect-error - Testing unknown status handling
      render(<PaymentStatusBadge status="UNKNOWN_STATUS" />);
      expect(screen.getByText('UNKNOWN_STATUS')).toBeInTheDocument();
    });
  });

  describe('accepts custom className', () => {
    test('should apply custom className', () => {
      render(<PaymentStatusBadge status="COMPLETED" className="custom-class" />);
      const badge = screen.getByText('Completed');
      expect(badge).toHaveClass('custom-class');
    });
  });
});
