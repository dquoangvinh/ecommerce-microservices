'use client';

import { ShieldCheck, Truck, RefreshCw, Clock, Tag, BadgeCheck } from 'lucide-react';

const commitments = [
  {
    icon: BadgeCheck,
    text: '100% hàng thật',
  },
  {
    icon: Truck,
    text: 'Freeship mọi đơn',
  },
  {
    icon: ShieldCheck,
    text: 'Hoàn 200% nếu hàng giả',
  },
  {
    icon: RefreshCw,
    text: '30 ngày đổi trả',
  },
  {
    icon: Clock,
    text: 'Giao nhanh 2h',
  },
  {
    icon: Tag,
    text: 'Giá siêu rẻ',
  },
];

export function CommitmentBar() {
  return (
    <div className="bg-background">
      <div className="container mx-auto px-4">
        <div className="flex items-center py-2 overflow-x-auto scrollbar-hide">
          <span className="text-sm font-semibold text-primary whitespace-nowrap mr-4">
            Cam kết
          </span>
          <div className="flex items-center gap-6">
            {commitments.map((item, index) => (
              <div
                key={index}
                className="flex items-center gap-1.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                <item.icon className="h-4 w-4 text-primary" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
