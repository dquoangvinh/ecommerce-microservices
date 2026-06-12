/**
 * MSW Handlers Index
 *
 * Exports all MSW handlers for use with Next.js testProxy.
 *
 * Usage in tests:
 * ```typescript
 * import { test, expect, http, HttpResponse, passthrough } from 'next/experimental/testmode/playwright/msw';
 * import { allHandlers, productHandlers, paymentHandlers } from '../handlers';
 *
 * test.use({
 *   mswHandlers: [[...productHandlers, passthroughHandler], { scope: 'test' }],
 * });
 * ```
 */

// Product handlers
export {
  productHandlers,
  mockProducts,
  mockCategories,
  getProductsHandler,
  getProductByIdHandler,
  getProductBySlugHandler,
  getFeaturedProductsHandler,
  searchProductsHandler,
  getCategoriesHandler,
} from './products';

// Payment handlers
export {
  paymentHandlers,
  supportedPaymentMethods,
  paymentMethodDetails,
  getPaymentMethodsHandler,
  initializePaymentHandler,
  getPaymentByIdHandler,
} from './payment';

// Cart handlers
export {
  cartHandlers,
  resetMockCart,
  populateMockCart,
  getCartHandler,
  addToCartHandler,
  updateCartItemHandler,
  removeCartItemHandler,
  clearCartHandler,
} from './cart';

// Order handlers
export {
  orderHandlers,
  mockOrders,
  getOrdersHandler,
  getOrderByIdHandler,
  createOrderHandler,
  cancelOrderHandler,
} from './orders';

// Combined handlers for convenience
import { productHandlers } from './products';
import { paymentHandlers } from './payment';
import { cartHandlers } from './cart';
import { orderHandlers } from './orders';

/**
 * All handlers combined
 * Use with passthrough handler for requests not mocked
 */
export const allHandlers = [
  ...productHandlers,
  ...paymentHandlers,
  ...cartHandlers,
  ...orderHandlers,
];
