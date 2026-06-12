'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle, ItemGroup, ItemSeparator } from '@/components/ui/item';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription, CardAction } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Bar,
  BarChart,
  Label,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Plus,
  Eye,
  ArrowRight,
  RefreshCw,
  ShoppingCart,
  Users,
  ChevronRight,
  Clock,
  CreditCard,
  Package,
  AlertTriangle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SectionCards } from '@/components/admin/dashboard/section-cards';
import { ChartAreaInteractive } from '@/components/admin/dashboard/chart-area-interactive';
import { useDashboardData, type DateRange, type PendingTask, type LowStockItem, type RecentOrder, type OrderStatusData, type CategoryRevenueData, type TopProduct, type PaymentMethodStat } from '@/hooks/use-dashboard';

// Types imported from @/hooks/use-dashboard

// --- Chart configs ---

const orderStatusChartConfig = {
  count: { label: 'Số đơn' },
  pending: { label: 'Chờ xử lý', color: 'hsl(48, 96%, 53%)' },
  confirmed: { label: 'Đã xác nhận', color: 'hsl(217, 91%, 60%)' },
  processing: { label: 'Đang xử lý', color: 'hsl(239, 84%, 67%)' },
  shipped: { label: 'Đang giao', color: 'hsl(271, 91%, 65%)' },
  delivered: { label: 'Đã giao', color: 'hsl(142, 71%, 45%)' },
  cancelled: { label: 'Đã hủy', color: 'hsl(0, 84%, 60%)' },
} satisfies ChartConfig;

const categoryChartConfig = {
  revenue: { label: 'Doanh thu' },
  phone: { label: 'Điện thoại', color: 'hsl(221, 83%, 53%)' },
  laptop: { label: 'Laptop', color: 'hsl(142, 71%, 45%)' },
  accessory: { label: 'Phụ kiện', color: 'hsl(48, 96%, 53%)' },
  tablet: { label: 'Tablet', color: 'hsl(271, 91%, 65%)' },
  other: { label: 'Khác', color: 'hsl(0, 0%, 60%)' },
} satisfies ChartConfig;

const paymentMethodChartConfig = {
  count: { label: 'Số giao dịch' },
  COD: { label: 'COD', color: 'hsl(142, 71%, 45%)' },
  MOMO: { label: 'MoMo', color: 'hsl(330, 81%, 60%)' },
  VNPAY: { label: 'VNPay', color: 'hsl(217, 91%, 60%)' },
  BANK_TRANSFER: { label: 'Chuyển khoản', color: 'hsl(48, 96%, 53%)' },
} satisfies ChartConfig;

const paymentMethodColors: Record<string, string> = {
  COD: 'var(--color-COD)',
  MOMO: 'var(--color-MOMO)',
  VNPAY: 'var(--color-VNPAY)',
  BANK_TRANSFER: 'var(--color-BANK_TRANSFER)',
};

// --- Helpers ---

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatCompactCurrency = (amount: number) => {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(1)}tỷ`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(0)}tr`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(0)}k`;
  return amount.toString();
};

const formatNumber = (num: number) => new Intl.NumberFormat('vi-VN').format(num);

// --- Component ---

export default function AdminDashboardPage() {
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const t = useTranslations('admin.dashboard');

  const {
    stats, orderStatusData, pendingTasks, revenueData, recentOrders,
    topProducts, categoryData, paymentMethodData, lowStockItems,
    isLoading, isRefreshing, refetchAll,
  } = useDashboardData(dateRange);

  const formatTimeAgo = (dateString: string) => {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return t('timeAgo.justNow');
    if (diffMins < 60) return t('timeAgo.minutesAgo', { count: diffMins });
    if (diffHours < 24) return t('timeAgo.hoursAgo', { count: diffHours });
    return t('timeAgo.daysAgo', { count: diffDays });
  };

  // All data fetching handled by useDashboardData hook (TanStack Query)
  // - Automatic caching (5 min staleTime)
  // - Background refetch on stale
  // - Retry on failure
  // - Date range changes trigger automatic refetch via query key

  const totalOrders = useMemo(
    () => orderStatusData.reduce((sum, d) => sum + d.count, 0),
    [orderStatusData]
  );

  const totalCategoryRevenue = useMemo(
    () => categoryData.reduce((sum, d) => sum + d.revenue, 0),
    [categoryData]
  );

  // --- Loading skeleton ---
  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Stat cards skeleton */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-32 mt-1" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    paid: 'bg-emerald-100 text-emerald-800',
    inventory_reserved: 'bg-cyan-100 text-cyan-800',
    confirmed: 'bg-blue-100 text-blue-800',
    processing: 'bg-indigo-100 text-indigo-800',
    shipped: 'bg-purple-100 text-purple-800',
    delivered: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800',
    failed: 'bg-red-100 text-red-800',
  };

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      {/* Page Header */}
      <div className="flex items-center justify-between px-4 lg:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-balance">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetchAll()}
          disabled={isRefreshing}
        >
          <RefreshCw className={cn('h-4 w-4', isRefreshing && 'motion-safe:animate-spin')} aria-hidden="true" />
          {t('refresh')}
        </Button>
      </div>

      {/* KPI Section Cards (dashboard-01 pattern) */}
      <SectionCards stats={stats} />

      {/* Action Center — Pending Tasks + Low Stock (single card with tabs) */}
      <div className="px-4 lg:px-6">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader>
            <CardTitle>{t('actionCenter.title')}</CardTitle>
            <CardDescription>{t('actionCenter.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="orders">
              <TabsList>
                <TabsTrigger value="orders" className="gap-1.5">
                  <ShoppingCart className="h-3.5 w-3.5" />
                  {t('pendingTasks.title')}
                  {pendingTasks.length > 0 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1 tabular-nums">
                      {pendingTasks.reduce((s, t) => s + t.count, 0)}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="inventory" className="gap-1.5">
                  <Package className="h-3.5 w-3.5" />
                  {t('lowStock.title')}
                  {lowStockItems.length > 0 && (
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 ml-1 text-orange-600 border-orange-300 tabular-nums">
                      {lowStockItems.length}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="orders" className="mt-4 min-h-[200px]">
                {pendingTasks.length > 0 ? (
                  <ItemGroup>
                    {pendingTasks.map((task, i) => (
                      <React.Fragment key={task.href}>
                        <Item size="sm" variant="outline" asChild>
                          <Link href={task.href}>
                            <ItemMedia variant="icon">
                              <task.icon className={task.color} />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle>{t(`pendingTasks.${task.label}`)}</ItemTitle>
                            </ItemContent>
                            <ItemActions>
                              <Badge variant="secondary" className="tabular-nums">{task.count}</Badge>
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </ItemActions>
                          </Link>
                        </Item>
                        {i < pendingTasks.length - 1 && <ItemSeparator />}
                      </React.Fragment>
                    ))}
                  </ItemGroup>
                ) : (
                  <Empty className="border-0 py-6 md:py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <ShoppingCart />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm">{t('pendingTasks.empty')}</EmptyTitle>
                      <EmptyDescription>{t('pendingTasks.emptyDesc')}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </TabsContent>

              <TabsContent value="inventory" className="mt-4 min-h-[200px]">
                {lowStockItems.length > 0 ? (
                  <ItemGroup>
                    {lowStockItems.map((item, i) => (
                      <React.Fragment key={i}>
                        <Item size="sm" variant="outline">
                          <ItemMedia variant="icon">
                            <AlertTriangle className={item.critical ? 'text-red-500' : 'text-orange-500'} />
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle>{item.productName}</ItemTitle>
                            <ItemDescription>
                              {t('lowStock.stockCount', { count: item.currentStock })}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Badge variant={item.critical ? 'destructive' : 'outline'} className={item.critical ? '' : 'text-orange-600 border-orange-300'}>
                              {item.critical ? t('lowStock.outOfStock') : t('lowStock.low')}
                            </Badge>
                          </ItemActions>
                        </Item>
                        {i < lowStockItems.length - 1 && <ItemSeparator />}
                      </React.Fragment>
                    ))}
                    <div className="pt-3">
                      <Button variant="outline" size="sm" className="w-full" asChild>
                        <Link href="/admin/inventory">
                          {t('lowStock.viewAll')} <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </ItemGroup>
                ) : (
                  <Empty className="border-0 py-6 md:py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Package />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm">{t('lowStock.stable')}</EmptyTitle>
                      <EmptyDescription>{t('lowStock.stableDesc')}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
          <CardFooter>
            <Button variant="outline" size="sm" className="w-full" asChild>
              <Link href="/admin/orders">
                {t('actionCenter.viewAll')} <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Revenue Area Chart with interactive time range (dashboard-01 pattern) */}
      <div className="px-4 lg:px-6">
        <ChartAreaInteractive
          data={revenueData}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
        />
      </div>

      {/* Order Status Donut + Category Revenue Donut */}
      <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
        {/* Order Status Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-balance">{t('orderStatusChart.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={orderStatusChartConfig} className="mx-auto aspect-square h-64">
              <PieChart>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      nameKey="status"
                      formatter={(value) => [formatNumber(value as number), '']}
                    />
                  }
                />
                <Pie
                  data={orderStatusData}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={60}
                  outerRadius={90}
                  strokeWidth={2}
                >
                  <Label
                    content={({ viewBox }) => {
                      if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                        return (
                          <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                            <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-bold tabular-nums">
                              {formatNumber(totalOrders)}
                            </tspan>
                            <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 20} className="fill-muted-foreground text-xs">
                              {t('stats.orders')}
                            </tspan>
                          </text>
                        );
                      }
                    }}
                  />
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="status" className="flex-wrap gap-2 text-xs [&>*]:basis-auto" />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Category Revenue Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-balance">{t('categoryChart.title')}</CardTitle>
            <CardDescription>{t('categoryChart.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={categoryChartConfig} className="mx-auto aspect-square h-64">
              <PieChart>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      nameKey="category"
                      formatter={(value) => [formatCompactCurrency(value as number), '']}
                    />
                  }
                />
                <Pie
                  data={categoryData}
                  dataKey="revenue"
                  nameKey="category"
                  innerRadius={60}
                  outerRadius={90}
                  strokeWidth={2}
                >
                  <Label
                    content={({ viewBox }) => {
                      if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                        return (
                          <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                            <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-lg font-bold tabular-nums">
                              {formatCompactCurrency(totalCategoryRevenue)}
                            </tspan>
                            <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 20} className="fill-muted-foreground text-xs">
                              {t('stats.revenue')}
                            </tspan>
                          </text>
                        );
                      }
                    }}
                  />
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="category" className="flex-wrap gap-2 text-xs [&>*]:basis-auto" />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Products Bar + Payment Method Donut */}
      <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
        {/* Top Selling Products - Horizontal Bar */}
        <Card>
          <CardHeader>
            <CardTitle className="text-balance">{t('topProducts.title')}</CardTitle>
            <CardDescription>{t('topProducts.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length > 0 ? (
              <ChartContainer config={{ quantitySold: { label: 'Đã bán', color: 'hsl(217, 91%, 60%)' } }} className="h-64">
                <BarChart data={topProducts} layout="vertical" margin={{ left: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="productName" width={150} tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => {
                    const label = payload.value;
                    const truncated = label.length > 22 ? label.slice(0, 22) + '…' : label;
                    return (
                      <g transform={`translate(${x},${y})`}>
                        <title>{label}</title>
                        <text x={-5} y={0} dy={4} textAnchor="end" fill="#666" fontSize={11}>{truncated}</text>
                      </g>
                    );
                  }} />
                  <ChartTooltip content={<ChartTooltipContent formatter={(value) => [formatNumber(value as number) + ' sản phẩm', '']} />} />
                  <Bar dataKey="quantitySold" fill="var(--color-quantitySold)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">{t('noData')}</p>
            )}
          </CardContent>
        </Card>

        {/* Payment Method Breakdown - Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-balance">{t('paymentMethods.title')}</CardTitle>
            <CardDescription>{t('paymentMethods.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentMethodData.length > 0 ? (
              <ChartContainer config={paymentMethodChartConfig} className="mx-auto aspect-square h-64">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="method" formatter={(value) => [formatNumber(value as number) + ' giao dịch', '']} />} />
                  <Pie data={paymentMethodData} dataKey="count" nameKey="method" innerRadius={60} outerRadius={90} strokeWidth={2}>
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                          const total = paymentMethodData.reduce((s, d) => s + d.count, 0);
                          return (
                            <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                              <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-bold tabular-nums">{formatNumber(total)}</tspan>
                              <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 20} className="fill-muted-foreground text-xs">giao dịch</tspan>
                            </text>
                          );
                        }
                      }}
                    />
                  </Pie>
                  <ChartLegend content={<ChartLegendContent nameKey="method" className="flex-wrap gap-2 text-xs [&>*]:basis-auto" />} />
                </PieChart>
              </ChartContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">{t('noData')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders */}
      <div className="px-4 lg:px-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-balance">{t('recentOrders.title')}</CardTitle>
              <CardDescription>{t('recentOrders.subtitle', { count: recentOrders.length })}</CardDescription>
            </div>
            <CardAction>
              <Link href="/admin/orders">
                <Button variant="ghost" size="sm">
                  {t('recentOrders.viewAll')}
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentOrders.map((order) => {
                const statusKey = order.status.toLowerCase() as 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'failed';
                return (
                  <div key={order.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="space-y-1">
                      <Link href={`/admin/orders/${order.id}`} className="font-medium hover:underline">
                        {order.orderNumber}
                      </Link>
                      <p className="text-sm text-muted-foreground">{order.customerName}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-medium tabular-nums">{formatCurrency(order.total)}</p>
                      <div className="flex items-center gap-2">
                        <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', statusColors[statusKey])}>
                          {t(`recentOrders.${statusKey}`)}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatTimeAgo(order.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-balance">{t('quickActions.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/admin/products/new">
              <Button variant="outline" className="w-full justify-start">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('quickActions.addProduct')}
              </Button>
            </Link>
            <Link href="/admin/orders?status=PENDING">
              <Button variant="outline" className="w-full justify-start">
                <ShoppingCart className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('quickActions.pendingOrders')}
              </Button>
            </Link>
            <Link href="/admin/customers">
              <Button variant="outline" className="w-full justify-start">
                <Users className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('quickActions.manageCustomers')}
              </Button>
            </Link>
            <Link href="/admin/analytics">
              <Button variant="outline" className="w-full justify-start">
                <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('quickActions.viewReports')}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
      </div>
      </div>
    </div>
  );
}
