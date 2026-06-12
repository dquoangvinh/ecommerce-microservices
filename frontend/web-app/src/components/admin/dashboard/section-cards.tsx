'use client';

import { useTranslations } from 'next-intl';
import {
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

// --- Types ---

interface DashboardStats {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  ordersChange: number;
  totalCustomers: number;
  customersChange: number;
  averageOrderValue: number;
  aovChange: number;
}

interface StatCardDef {
  nameKey: string;
  descKey: string;
  value: string;
  change: number;
}

// --- Formatters ---

const formatCurrency = (amount: number) => {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace('.', ',')} triệu`;
  }
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatNumber = (num: number) => new Intl.NumberFormat('vi-VN').format(num);

// --- Component ---

export function SectionCards({ stats }: { stats: DashboardStats | null }) {
  const t = useTranslations('admin.dashboard');

  if (!stats) return null;

  const cards: StatCardDef[] = [
    {
      nameKey: 'revenue',
      descKey: 'revenueDesc',
      value: formatCurrency(stats.totalRevenue ?? 0),
      change: stats.revenueChange ?? 0,
    },
    {
      nameKey: 'orders',
      descKey: 'ordersDesc',
      value: formatNumber(stats.totalOrders ?? 0),
      change: stats.ordersChange ?? 0,
    },
    {
      nameKey: 'customers',
      descKey: 'customersDesc',
      value: formatNumber(stats.totalCustomers ?? 0),
      change: stats.customersChange ?? 0,
    },
    {
      nameKey: 'aov',
      descKey: 'aovDesc',
      value: formatCurrency(stats.averageOrderValue ?? 0),
      change: stats.aovChange ?? 0,
    },
  ];

  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
      {cards.map((card) => {
        const isPositive = card.change >= 0;
        const TrendIcon = isPositive ? TrendingUp : TrendingDown;
        const changeStr = `${isPositive ? '+' : ''}${card.change}%`;

        return (
          <Card key={card.nameKey} className="@container/card">
            <CardHeader>
              <CardDescription>{t(`stats.${card.nameKey}`)}</CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {card.value}
              </CardTitle>
              <CardAction>
                <Badge variant="outline">
                  <TrendIcon aria-hidden="true" />
                  <span className="tabular-nums">{changeStr}</span>
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                {isPositive
                  ? t('stats.trendUp', { value: `${card.change}%` })
                  : t('stats.trendDown', { value: `${Math.abs(card.change)}%` })}
                <TrendIcon className="size-4" aria-hidden="true" />
              </div>
              <div className="text-muted-foreground">
                {t(`stats.${card.descKey}`)}
              </div>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
