'use client';

import { useTranslations } from 'next-intl';
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

// --- Types ---

type DateRange = '7d' | '30d' | '90d';

interface RevenueDataPoint {
  date: string;
  revenue: number;
  orders: number;
}

// --- Config ---

const chartConfig = {
  revenue: { label: 'Doanh thu', color: 'hsl(221, 83%, 53%)' },
  orders: { label: 'Đơn hàng', color: 'hsl(142, 71%, 45%)' },
} satisfies ChartConfig;

// --- Formatters ---

const formatVND = (amount: number) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);

const formatCompact = (amount: number) => {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(1)}tỷ`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(0)}tr`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(0)}k`;
  return amount.toString();
};

const formatNum = (num: number) => new Intl.NumberFormat('vi-VN').format(num);

// --- Component ---

interface ChartAreaInteractiveProps {
  data: RevenueDataPoint[];
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
}

export function ChartAreaInteractive({
  data,
  dateRange,
  onDateRangeChange,
}: ChartAreaInteractiveProps) {
  const t = useTranslations('admin.dashboard');

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle className="text-balance">{t('revenueChart.title')}</CardTitle>
        <CardDescription>{t('revenueChart.subtitle')}</CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={dateRange}
            onValueChange={(value) => {
              if (value) onDateRangeChange(value as DateRange);
            }}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:!px-4 @[767px]/card:flex"
          >
            {(['90d', '30d', '7d'] as const).map((range) => (
              <ToggleGroupItem key={range} value={range}>
                {t(`dateRange.${range}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Select value={dateRange} onValueChange={(v) => onDateRangeChange(v as DateRange)} name="dateRange">
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Chọn khoảng thời gian"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {(['90d', '30d', '7d'] as const).map((range) => (
                <SelectItem key={range} value={range} className="rounded-lg">
                  {t(`dateRange.${range}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
          <AreaChart data={data} accessibilityLayer>
            <defs>
              <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => {
                const d = new Date(value);
                return `${d.getDate()}/${d.getMonth() + 1}`;
              }}
              minTickGap={32}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => formatCompact(value)}
              width={50}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    if (name === 'revenue') return [formatVND(value as number), t('revenueChart.revenue')];
                    return [formatNum(value as number), t('revenueChart.orders')];
                  }}
                  labelFormatter={(label) => {
                    const d = new Date(label);
                    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                  }}
                />
              }
            />
            <Area
              dataKey="revenue"
              type="natural"
              fill="url(#fillRevenue)"
              stroke="var(--color-revenue)"
              strokeWidth={2}
            />
            <ChartLegend content={<ChartLegendContent />} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
