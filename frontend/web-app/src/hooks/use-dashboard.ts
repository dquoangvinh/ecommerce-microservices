'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { api } from '@/lib/api/client';
import { config } from '@/config';
import { Clock, CreditCard, Package } from 'lucide-react';

// --- Types ---

export interface DashboardStats {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  ordersChange: number;
  totalCustomers: number;
  customersChange: number;
  averageOrderValue: number;
  aovChange: number;
}

export interface RevenueDataPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface OrderStatusData {
  status: string;
  count: number;
  fill: string;
}

export interface CategoryRevenueData {
  category: string;
  revenue: number;
  fill: string;
}

export interface RecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  total: number;
  status: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  createdAt: string;
}

export interface TopProduct {
  productId: string;
  productName: string;
  quantitySold: number;
  totalRevenue: number;
}

export interface PaymentMethodStat {
  method: string;
  count: number;
  totalAmount: number;
  fill: string;
}

export interface PendingTask {
  label: string;
  count: number;
  href: string;
  icon: React.ElementType;
  color: string;
}

export interface LowStockItem {
  productName: string;
  currentStock: number;
  critical: boolean;
}

export type DateRange = '7d' | '30d' | '90d';

// --- Helpers ---

interface OrderStatsResponse {
  totalRevenue?: number;
  revenueChange?: number;
  totalOrders?: number;
  ordersChange?: number;
  averageOrderValue?: number;
  aovChange?: number;
  ordersByStatus?: Record<string, number>;
}

interface UserStatsResponse {
  totalUsers?: number;
  newUsersChange?: number;
}

interface RevenueReportResponse {
  dataPoints?: Array<{ date?: string; label?: string; revenue?: number; orderCount?: number }>;
}

interface OrderResponse {
  id: string;
  orderNumber: string;
  customerName?: string;
  userEmail?: string;
  totalAmount?: number;
  total?: number;
  status?: string;
  createdAt: string;
}

interface InventoryItemResponse {
  productName?: string;
  availableQuantity: number;
}

const paymentMethodColors: Record<string, string> = {
  COD: 'var(--color-COD)',
  MOMO: 'var(--color-MOMO)',
  VNPAY: 'var(--color-VNPAY)',
  BANK_TRANSFER: 'var(--color-BANK_TRANSFER)',
};

const statusFillColors: Record<string, string> = {
  pending: 'var(--color-pending)',
  confirmed: 'var(--color-confirmed)',
  processing: 'var(--color-processing)',
  shipped: 'var(--color-shipped)',
  delivered: 'var(--color-delivered)',
  cancelled: 'var(--color-cancelled)',
};

// --- Query keys ---

const dashboardKeys = {
  all: ['dashboard'] as const,
  stats: (range: DateRange) => [...dashboardKeys.all, 'stats', range] as const,
  recentOrders: () => [...dashboardKeys.all, 'recentOrders'] as const,
  userStats: () => [...dashboardKeys.all, 'userStats'] as const,
  revenue: (range: DateRange) => [...dashboardKeys.all, 'revenue', range] as const,
  topProducts: (range: DateRange) => [...dashboardKeys.all, 'topProducts', range] as const,
  categoryRevenue: (range: DateRange) => [...dashboardKeys.all, 'categoryRevenue', range] as const,
  paymentMethods: () => [...dashboardKeys.all, 'paymentMethods'] as const,
  inventory: () => [...dashboardKeys.all, 'inventory'] as const,
};

// --- Fetch functions ---

async function fetchOrderStats(token: string, range: DateRange): Promise<{
  stats: DashboardStats;
  orderStatusData: OrderStatusData[];
  pendingTasks: PendingTask[];
}> {
  const [orderStatsRes, userStatsRes] = await Promise.allSettled([
    api.get<{ data: OrderStatsResponse }>(`${config.endpoints.adminOrders}/stats?range=${range}`, { token }),
    api.get<{ data: UserStatsResponse }>(`${config.endpoints.adminUsers}/stats`, { token }),
  ]);

  const orderStats = orderStatsRes.status === 'fulfilled' ? orderStatsRes.value?.data : null;
  const userStats = userStatsRes.status === 'fulfilled' ? userStatsRes.value?.data : null;

  const totalRev = orderStats?.totalRevenue ?? 0;
  const totalOrd = orderStats?.totalOrders ?? 1;

  const stats: DashboardStats = {
    totalRevenue: totalRev,
    revenueChange: orderStats?.revenueChange ?? 0,
    totalOrders: totalOrd,
    ordersChange: orderStats?.ordersChange ?? 0,
    totalCustomers: userStats?.totalUsers ?? 0,
    customersChange: userStats?.newUsersChange ?? 0,
    averageOrderValue: orderStats?.averageOrderValue ?? (totalOrd > 0 ? Math.round(totalRev / totalOrd) : 0),
    aovChange: orderStats?.aovChange ?? 0,
  };

  const statusMap = (orderStats?.ordersByStatus ?? {}) as Record<string, number>;
  const orderStatusData: OrderStatusData[] = [
    { status: 'pending', count: statusMap.PENDING ?? 0, fill: statusFillColors.pending },
    { status: 'confirmed', count: statusMap.CONFIRMED ?? 0, fill: statusFillColors.confirmed },
    { status: 'processing', count: statusMap.PROCESSING ?? 0, fill: statusFillColors.processing },
    { status: 'shipped', count: statusMap.SHIPPED ?? 0, fill: statusFillColors.shipped },
    { status: 'delivered', count: statusMap.DELIVERED ?? statusMap.COMPLETED ?? 0, fill: statusFillColors.delivered },
    { status: 'cancelled', count: statusMap.CANCELLED ?? 0, fill: statusFillColors.cancelled },
  ];

  const pendingTasks: PendingTask[] = [];
  const pendingCount = statusMap.PENDING ?? 0;
  const paymentPending = statusMap.PAYMENT_PENDING ?? 0;
  const processingCount = statusMap.PROCESSING ?? 0;
  if (pendingCount > 0) pendingTasks.push({ label: 'pendingOrders', count: pendingCount, href: '/admin/orders?status=PENDING', icon: Clock, color: 'text-yellow-600' });
  if (paymentPending > 0) pendingTasks.push({ label: 'paymentPending', count: paymentPending, href: '/admin/orders?status=PAYMENT_PENDING', icon: CreditCard, color: 'text-blue-600' });
  if (processingCount > 0) pendingTasks.push({ label: 'processingOrders', count: processingCount, href: '/admin/orders?status=PROCESSING', icon: Package, color: 'text-indigo-600' });

  return { stats, orderStatusData, pendingTasks };
}

async function fetchRevenueData(token: string, range: DateRange): Promise<RevenueDataPoint[]> {
  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const endDate = new Date().toISOString().split('T')[0];
  const startDateStr = new Date(Date.now() - rangeDays * 86400000).toISOString().split('T')[0];

  const res = await api.get<{ data: RevenueReportResponse }>(
    `${config.endpoints.adminOrders}/reports/revenue?startDate=${startDateStr}&endDate=${endDate}&period=DAILY`,
    { token }
  );
  const dataPoints = res?.data?.dataPoints ?? [];
  return dataPoints.map((dp) => ({
    date: dp.date ?? dp.label ?? '',
    revenue: dp.revenue ?? 0,
    orders: dp.orderCount ?? 0,
  }));
}

async function fetchRecentOrders(token: string): Promise<RecentOrder[]> {
  const res = await api.get<{ data: OrderResponse[] | { content: OrderResponse[] } }>(
    `${config.endpoints.adminOrders}?size=5&sort=createdAt,desc`,
    { token }
  );
  const orders = Array.isArray(res?.data) ? res.data : (res?.data as { content: OrderResponse[] })?.content ?? [];
  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName ?? o.userEmail ?? 'Khách hàng',
    total: o.totalAmount ?? o.total ?? 0,
    status: (o.status ?? 'PENDING') as RecentOrder['status'],
    createdAt: o.createdAt,
  }));
}

async function fetchTopProducts(token: string, range: DateRange): Promise<TopProduct[]> {
  const res = await api.get<{ data: TopProduct[] }>(
    `${config.endpoints.adminOrders}/reports/top-products?limit=5&range=${range}`,
    { token }
  );
  const products = Array.isArray(res?.data) ? res.data : [];
  return products.map((p) => ({
    productId: p.productId,
    productName: p.productName ?? 'Không rõ',
    quantitySold: p.quantitySold ?? 0,
    totalRevenue: p.totalRevenue ?? 0,
  }));
}

async function fetchCategoryRevenue(token: string, range: DateRange): Promise<CategoryRevenueData[]> {
  const res = await api.get<{ data: Array<{ category: string; revenue: number }> }>(
    `${config.endpoints.adminOrders}/reports/revenue-by-category?range=${range}`,
    { token }
  );
  const cats = res?.data ?? [];
  const catColors = ['var(--color-phone)', 'var(--color-laptop)', 'var(--color-accessory)', 'var(--color-tablet)', 'var(--color-other)'];
  return cats.map((c, i) => ({
    category: c.category || 'Khác',
    revenue: c.revenue,
    fill: catColors[i % catColors.length],
  }));
}

async function fetchPaymentMethods(token: string): Promise<PaymentMethodStat[]> {
  const res = await api.get<{ data: Array<{ method: string; count: number; totalAmount: number }> }>(
    `${config.endpoints.adminPayments}/stats/methods`,
    { token }
  );
  const methods = Array.isArray(res?.data) ? res.data : [];
  return methods.map((m) => ({
    method: m.method,
    count: m.count ?? 0,
    totalAmount: m.totalAmount ?? 0,
    fill: paymentMethodColors[m.method] ?? 'var(--color-COD)',
  }));
}

async function fetchLowStockItems(token: string): Promise<LowStockItem[]> {
  // `${endpoints.inventory}` (no sub-path) is a POST-only create endpoint on
  // the backend. The paginated list lives at `/search` — calling the root
  // with GET returns 500 "Method GET not supported", which the gateway then
  // surfaces as 503 via the circuit breaker fallback.
  const res = await api.get<{ data: { content?: InventoryItemResponse[] } | InventoryItemResponse[] }>(
    `${config.endpoints.inventory}/search?size=5&sort=availableQuantity,asc`,
    { token }
  );
  const items: InventoryItemResponse[] = Array.isArray(res?.data)
    ? res.data
    : (res?.data as { content?: InventoryItemResponse[] })?.content ?? [];
  return items
    .filter((item) => item.availableQuantity <= 10)
    .map((item) => ({
      productName: item.productName ?? 'Không rõ',
      currentStock: item.availableQuantity ?? 0,
      critical: item.availableQuantity <= 3,
    }));
}

// --- Main hook ---

const STALE_TIME = 5 * 60 * 1000; // 5 minutes

export function useDashboardData(dateRange: DateRange) {
  const { data: session, status } = useSession();
  const token = session?.accessToken as string;
  const enabled = status === 'authenticated' && !!token;

  const statsQuery = useQuery({
    queryKey: dashboardKeys.stats(dateRange),
    queryFn: () => fetchOrderStats(token, dateRange),
    enabled,
    staleTime: STALE_TIME,
  });

  const revenueQuery = useQuery({
    queryKey: dashboardKeys.revenue(dateRange),
    queryFn: () => fetchRevenueData(token, dateRange),
    enabled,
    staleTime: STALE_TIME,
  });

  const recentOrdersQuery = useQuery({
    queryKey: dashboardKeys.recentOrders(),
    queryFn: () => fetchRecentOrders(token),
    enabled,
    staleTime: STALE_TIME,
  });

  const topProductsQuery = useQuery({
    queryKey: dashboardKeys.topProducts(dateRange),
    queryFn: () => fetchTopProducts(token, dateRange),
    enabled,
    staleTime: STALE_TIME,
  });

  const categoryRevenueQuery = useQuery({
    queryKey: dashboardKeys.categoryRevenue(dateRange),
    queryFn: () => fetchCategoryRevenue(token, dateRange),
    enabled,
    staleTime: STALE_TIME,
  });

  const paymentMethodsQuery = useQuery({
    queryKey: dashboardKeys.paymentMethods(),
    queryFn: () => fetchPaymentMethods(token),
    enabled,
    staleTime: STALE_TIME,
  });

  const inventoryQuery = useQuery({
    queryKey: dashboardKeys.inventory(),
    queryFn: () => fetchLowStockItems(token),
    enabled,
    staleTime: STALE_TIME,
  });

  const isLoading = statsQuery.isLoading || revenueQuery.isLoading;
  const isRefreshing = statsQuery.isFetching && !statsQuery.isLoading;

  const refetchAll = () => {
    statsQuery.refetch();
    revenueQuery.refetch();
    recentOrdersQuery.refetch();
    topProductsQuery.refetch();
    categoryRevenueQuery.refetch();
    paymentMethodsQuery.refetch();
    inventoryQuery.refetch();
  };

  return {
    stats: statsQuery.data?.stats ?? null,
    orderStatusData: statsQuery.data?.orderStatusData ?? [],
    pendingTasks: statsQuery.data?.pendingTasks ?? [],
    revenueData: revenueQuery.data ?? [],
    recentOrders: recentOrdersQuery.data ?? [],
    topProducts: topProductsQuery.data ?? [],
    categoryData: categoryRevenueQuery.data ?? [],
    paymentMethodData: paymentMethodsQuery.data ?? [],
    lowStockItems: inventoryQuery.data ?? [],
    isLoading,
    isRefreshing,
    refetchAll,
  };
}
