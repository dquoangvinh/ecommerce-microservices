import type { OrderStatus } from '@/types';

/**
 * Single source of truth for admin order-status transitions.
 *
 * MUST mirror the backend exactly:
 * - Forward transitions: order-service `AdminOrderService.updateStatus` `allowed` map
 *   (each current status maps to exactly one valid next status).
 * - Cancellable states: order-service `AdminOrderService.canBeCancelled`.
 *
 * Cancellation is a SEPARATE backend endpoint (`POST /admin/orders/{id}/cancel`
 * with saga compensation) — it is NOT a transition through `updateStatus`.
 * Sending `status=CANCELLED` to `PATCH /status` is always rejected (400) by the
 * backend because CANCELLED is not a target in the `allowed` map.
 */
const FORWARD: Partial<Record<OrderStatus, OrderStatus>> = {
  PAID: 'PROCESSING',
  INVENTORY_RESERVED: 'PROCESSING',
  PROCESSING: 'SHIPPED',
  SHIPPED: 'DELIVERED',
  DELIVERED: 'COMPLETED',
};

const CANCELLABLE: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  'PENDING',
  'PAYMENT_PENDING',
  'PAID',
  'PROCESSING',
]);

/** The single valid next status for `current`, or null if there is none. */
export function nextStatus(current: OrderStatus): OrderStatus | null {
  return FORWARD[current] ?? null;
}

/** Whether `current` can be cancelled via the admin cancel endpoint. */
export function canCancel(current: OrderStatus): boolean {
  return CANCELLABLE.has(current);
}

/**
 * i18n key (relative to the `admin.orders` namespace) for the action button
 * that advances `current` to its next status, or null if no forward action.
 */
export function forwardActionKey(current: OrderStatus): string | null {
  switch (nextStatus(current)) {
    case 'PROCESSING':
      return 'actions.startProcessing';
    case 'SHIPPED':
      return 'actions.markShipped';
    case 'DELIVERED':
      return 'actions.markDelivered';
    case 'COMPLETED':
      return 'actions.markCompleted';
    default:
      return null;
  }
}

/**
 * The next status valid for EVERY status in `statuses`, or null when the
 * selection is empty, terminal, or mixed (no common valid transition).
 * Used to failure-proof bulk actions on heterogeneous selections.
 */
export function commonNextStatus(statuses: readonly OrderStatus[]): OrderStatus | null {
  if (statuses.length === 0) return null;
  const target = nextStatus(statuses[0]);
  if (!target) return null;
  return statuses.every((s) => nextStatus(s) === target) ? target : null;
}
