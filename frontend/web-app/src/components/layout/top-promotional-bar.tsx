'use client';

import { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';

interface Promotion {
  id: string;
  text: string;
  highlight?: string;
  link: string;
}

const defaultPromotion: Promotion = {
  id: 'freeship-2026',
  text: 'Freeship đơn từ 500K, giảm thêm với',
  highlight: 'TECHUB MEMBER',
  link: '/promotions',
};

interface TopPromotionalBarProps {
  promotion?: Promotion;
}

export function TopPromotionalBar({ promotion = defaultPromotion }: TopPromotionalBarProps) {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="relative bg-primary text-primary-foreground">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-center py-2 text-sm">
          <Link
            href={promotion.link}
            className="flex items-center gap-1 hover:underline"
          >
            <span>{promotion.text}</span>
            {promotion.highlight && (
              <span className="font-bold text-yellow-300">
                {promotion.highlight}
              </span>
            )}
          </Link>
        </div>
      </div>

      <button
        onClick={() => setIsVisible(false)}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full transition-colors"
        aria-label="Đóng thông báo khuyến mãi"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
