// User types
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export type UserRoleName = 'ROLE_USER' | 'ROLE_ADMIN';

export type UserActivityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_RESET_REQUEST'
  | 'PASSWORD_RESET_SUCCESS'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_UNLOCKED'
  | 'EMAIL_VERIFIED'
  | 'TWO_FACTOR_ENABLED'
  | 'TWO_FACTOR_DISABLED'
  | 'TWO_FACTOR_REQUIRED'
  | 'TWO_FACTOR_SUCCESS'
  | 'TWO_FACTOR_FAILED'
  | 'TWO_FACTOR_BACKUP_REGENERATED'
  | 'TOKEN_REFRESH';

export interface User {
  id: string;
  email: string;
  fullName: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  nickname?: string;
  dateOfBirth?: string;
  gender?: string;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  updatedAt: string;
}

// Admin User types (extended)
export interface AdminUser {
  id: string;
  username?: string;
  email: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  nickname?: string;
  dateOfBirth?: string;
  gender?: string;
  status: UserStatus;
  emailVerified: boolean;
  lastLoginAt?: string;
  roles: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface UserActivity {
  id: string;
  userId?: string;
  username?: string;
  email?: string;
  eventType: UserActivityEventType;
  ipAddress?: string;
  userAgent?: string;
  location?: string;
  success: boolean;
  failureReason?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface UserOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
}

export interface UpdateUserRequest {
  email?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  nickname?: string;
  dateOfBirth?: string;
  gender?: string;
}

export interface AdminUserFilters {
  status?: UserStatus;
  emailVerified?: boolean;
  startDate?: string;
  endDate?: string;
  keyword?: string;
}

// Product types
export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'ARCHIVED' | 'OUT_OF_STOCK';

export interface ProductVariantOption {
  id: string;
  name: string;
  displayOrder: number;
  values: string[];
}

export interface ProductVariant {
  id: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  imageUrl?: string;
  isDefault: boolean;
  active: boolean;
  sortOrder: number;
  optionValues: Record<string, string>;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description?: string;
  shortDescription?: string;
  price: number;
  compareAtPrice?: number;
  status: ProductStatus;
  thumbnailUrl?: string;
  featured: boolean;
  categories: Category[];
  images: ProductImage[];
  averageRating?: number;
  reviewCount?: number;
  stockQuantity?: number;
  soldCount?: number;
  freeShipping?: boolean;
  expressDelivery?: boolean;
  isAuthentic?: boolean;
  variantOptions?: ProductVariantOption[];
  variants?: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductImage {
  id: string;
  url: string;
  altText?: string;
  sortOrder: number;
  primary: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  parent?: Category;
  children?: Category[];
  sortOrder?: number;
  active: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCategoryRequest {
  name: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  sortOrder?: number;
  active?: boolean;
}

export interface UpdateCategoryRequest extends Partial<CreateCategoryRequest> {}

// Review types
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title?: string;
  comment?: string;
  status: ReviewStatus;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ReviewStats {
  productId: string;
  totalReviews: number;
  averageRating: number;
  ratingDistribution: Record<number, number>;
  ratingPercentages: Record<number, number>;
  verifiedPurchaseCount: number;
  verifiedPurchasePercentage: number;
  reviewsWithPhotos: number;
  pendingReviewCount: number;
  recentReviewCount: number;
  recentAverageRating: number;
  ratingTrend: 'positive' | 'negative' | 'neutral';
}

export interface CreateReviewRequest {
  rating: number;
  title?: string;
  comment?: string;
}

// Cart types
export interface CartItem {
  productId: string;
  productName: string;
  productSlug: string;
  productImage?: string;
  sku: string;
  price: number;
  quantity: number;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  totalItems: number;
  totalAmount: number;
  updatedAt: string;
}

// Order types
export interface OrderStatusHistoryEntry {
  id: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  comment?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  items: OrderItem[];
  shippingAddress: Address;
  billingAddress?: Address;
  subtotal: number;
  shippingCost: number;
  tax: number;
  discount: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  notes?: string;
  statusHistory?: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'PENDING'
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'INVENTORY_RESERVED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productImage?: string;
  sku: string;
  price: number;
  quantity: number;
  total: number;
}

// Legacy Address interface (used in checkout/orders)
export interface Address {
  id?: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

// Address types matching backend user-service
export type AddressType = 'SHIPPING' | 'BILLING';

export interface UserAddress {
  id: string;
  type: AddressType;
  recipientName: string;
  phone?: string;
  streetAddress: string;
  city: string;
  state?: string;
  ward?: string;
  postalCode?: string;
  country: string;
  isDefault: boolean;
}

export interface CreateAddressRequest {
  type?: AddressType;
  recipientName: string;
  phone?: string;
  streetAddress: string;
  city: string;
  state?: string;
  ward?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
}

export interface UpdateAddressRequest {
  type?: AddressType;
  recipientName?: string;
  phone?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  ward?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

// Search & Filter types
export interface ProductFilters {
  keyword?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  status?: string;
  featured?: boolean;
  sortBy?: 'name' | 'price' | 'createdAt' | 'rating';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginationParams {
  page?: number;
  size?: number;
}

// Recommendation types
export interface Recommendation {
  productId: string;
  productName: string;
  categoryId: string;
  categoryName: string;
  score: number;
  reason?: string;
}

export interface SimilarProduct {
  productId: string;
  productName: string;
  categoryId: string;
  categoryName: string;
  similarityScore: number;
  metadata?: Record<string, unknown>;
}

export interface TrendingProduct {
  productId: string;
  categoryId: string;
  trendDate: string;
  viewCount: number;
  purchaseCount: number;
  cartCount: number;
  trendScore: number;
  rank: number;
}

export interface RecommendationWithProduct extends Recommendation {
  product?: Product;
}

export interface SimilarProductWithDetails extends SimilarProduct {
  product?: Product;
}

export interface TrendingProductWithDetails extends TrendingProduct {
  product?: Product;
}

export interface TrackEventRequest {
  productId: string;
  eventType: 'VIEW' | 'ADD_TO_CART' | 'PURCHASE' | 'WISHLIST';
  metadata?: Record<string, unknown>;
}

// Inventory types
export type InventoryStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export type StockMovementType =
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'ADJUSTMENT_PLUS'
  | 'ADJUSTMENT_MINUS'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'RETURN'
  | 'DAMAGED'
  | 'EXPIRED'
  | 'RESERVED'
  | 'RELEASED';

export interface InventoryItem {
  id: string;
  productId: string;
  sku?: string;
  warehouseId: string;
  warehouseName?: string;
  quantityAvailable: number;
  quantityReserved: number;
  quantityOnHand: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  lowStockThreshold?: number;
  status: InventoryStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface StockMovement {
  id: string;
  inventoryItemId: string;
  productId: string;
  movementType: StockMovementType;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  referenceId?: string;
  referenceType?: string;
  notes?: string;
  performedBy?: string;
  createdAt: string;
}

export interface StockAvailability {
  productId: string;
  sku?: string;
  totalAvailable: number;
  totalReserved: number;
  totalOnHand: number;
  status: InventoryStatus;
  inStock: boolean;
}

export interface AdjustStockRequest {
  productId: string;
  warehouseId: string;
  quantity: number;
  movementType: StockMovementType;
  referenceId?: string;
  referenceType?: string;
  notes?: string;
}

export interface CreateInventoryRequest {
  productId: string;
  sku?: string;
  warehouseId: string;
  initialQuantity: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  lowStockThreshold?: number;
}

export interface InventoryFilters {
  status?: InventoryStatus;
  lowStock?: boolean;
  outOfStock?: boolean;
  keyword?: string;
}

export interface InventoryStats {
  totalProducts: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalQuantityOnHand: number;
  totalQuantityReserved: number;
  totalQuantityAvailable: number;
}

// Payment types
export type PaymentMethod =
  | 'VNPAY'
  | 'MOMO'
  | 'BANK_TRANSFER'
  | 'COD';

export interface Payment {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionId?: string;
  providerTransactionId?: string;
  paymentUrl?: string;
  qrCodeUrl?: string;
  bankCode?: string;
  gatewayResponse?: string;
  expiredAt?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
  // Bank transfer enrichment (from merchant config)
  accountNumber?: string;
  accountName?: string;
}

export interface PaymentInitResponse {
  paymentId: string;
  orderId: string;
  transactionId: string;
  paymentUrl?: string;
  qrCodeUrl?: string;
  qrCodeData?: string;
  expiredAt?: string;
  success: boolean;
  errorCode?: string;
  errorMessage?: string;
  additionalData?: Record<string, string>;
}


export interface CreatePaymentRequest {
  orderId: string;
  userId: string;
  amount: number;
  currency?: string;
  method: PaymentMethod;
  returnUrl?: string;
}

export interface PaymentFilters {
  status?: PaymentStatus;
  method?: PaymentMethod;
  userId?: string;
  orderId?: string;
  startDate?: string;
  endDate?: string;
  minAmount?: number;
  maxAmount?: number;
}

// Change Password types
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ===== Loyalty Points Types =====

export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'DIAMOND';

export type LoyaltyTransactionType =
  | 'EARN'
  | 'REDEEM'
  | 'EXPIRE'
  | 'REFUND'
  | 'BONUS'
  | 'ADJUSTMENT'
  | 'PENDING'
  | 'CONFIRMED';

export type LoyaltyTransactionSource =
  | 'ORDER'
  | 'PROMOTION'
  | 'REFERRAL'
  | 'BIRTHDAY'
  | 'SIGNUP'
  | 'ADMIN'
  | 'SYSTEM';

export interface LoyaltyPoints {
  id: string;
  userId: string;
  availablePoints: number;
  pendingPoints: number;
  totalEarned: number;
  totalRedeemed: number;
  totalExpired: number;
  tier: LoyaltyTier;
  tierDisplayName: string;
  pointsToNextTier: number | null;
  nextTierName: string | null;
  equivalentVnd: number;
  earningRate: string;
  redemptionRate: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoyaltyPointsTransaction {
  id: string;
  userId: string;
  transactionType: LoyaltyTransactionType;
  points: number;
  balanceAfter: number;
  orderId?: string;
  orderNumber?: string;
  orderAmount?: number;
  discountAmount?: number;
  description: string;
  source: LoyaltyTransactionSource;
  expiresAt?: string;
  referenceId?: string;
  createdAt: string;
  transactionTypeDisplayName: string;
  sourceDisplayName: string;
  positive: boolean;
}

export interface PointsEarningPreview {
  basePoints: number;
  tierBonusPoints: number;
  promotionBonusPoints: number;
  totalPoints: number;
  orderAmount: number;
  tierMultiplier: number;
  description: string;
  motivationMessage: string;
}

export interface RedeemPointsRequest {
  points: number;
  description?: string;
}

export interface RedeemPointsResponse {
  success: boolean;
  pointsRedeemed: number;
  discountAmount: number;
  remainingPoints: number;
  transactionId?: string;
  message: string;
}

export interface MaxRedeemableResponse {
  maxPoints: number;
  maxDiscount: number;
  orderTotal: number;
}

export interface LoyaltyRules {
  vndPerPoint: number;
  redemptionVndPerPoint: number;
  minimumRedemptionPoints: number;
  maxRedemptionPercentage: number;
  pointsExpiryDays: number;
  earningRateDescription: string;
  redemptionRateDescription: string;
}
