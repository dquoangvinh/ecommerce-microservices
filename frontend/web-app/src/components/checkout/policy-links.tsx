'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RotateCcw, ShieldCheck, ChevronRight, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, badgeClasses } from '@/lib/utils';

interface PolicyLinksProps {
  /** Additional CSS classes */
  className?: string;
  /** Show inline or stacked layout */
  inline?: boolean;
  /** Use modals instead of links */
  useModals?: boolean;
}

// Policy configuration
const policies = [
  {
    id: 'return',
    title: 'Chính sách đổi trả',
    shortTitle: 'Đổi trả',
    icon: RotateCcw,
    href: '/policies/return',
    description: 'Đổi trả miễn phí trong 30 ngày',
    content: `
      **Chính sách đổi trả hàng**

      Chúng tôi cam kết mang đến sự hài lòng cho quý khách hàng.

      **Điều kiện đổi trả:**
      - Sản phẩm còn nguyên tem mác, chưa qua sử dụng
      - Đổi trả trong vòng 30 ngày kể từ ngày nhận hàng
      - Hóa đơn mua hàng còn hiệu lực

      **Quy trình đổi trả:**
      1. Liên hệ bộ phận CSKH qua hotline hoặc email
      2. Cung cấp mã đơn hàng và lý do đổi trả
      3. Đóng gói sản phẩm và gửi về địa chỉ chỉ định
      4. Nhận sản phẩm mới hoặc hoàn tiền trong 3-5 ngày làm việc

      **Lưu ý:**
      - Sản phẩm giảm giá trên 50% không áp dụng đổi trả
      - Chi phí vận chuyển đổi trả do khách hàng chịu
    `,
  },
  {
    id: 'guarantee',
    title: 'Cam kết chất lượng',
    shortTitle: 'Chất lượng',
    icon: ShieldCheck,
    href: '/policies/guarantee',
    description: 'Hàng chính hãng 100%',
    content: `
      **Cam kết chất lượng**

      **Chúng tôi cam kết:**
      - 100% sản phẩm chính hãng
      - Nguồn gốc xuất xứ rõ ràng
      - Bảo hành theo quy định của nhà sản xuất

      **Hoàn tiền 100% nếu:**
      - Sản phẩm không đúng mô tả
      - Sản phẩm bị lỗi do nhà sản xuất
      - Sản phẩm giả, nhái

      **Chính sách bảo hành:**
      - Thời gian bảo hành tùy theo sản phẩm
      - Bảo hành tại trung tâm ủy quyền
      - Hỗ trợ kỹ thuật miễn phí
    `,
  },
];

/**
 * Policy modal component
 */
function PolicyModal({
  policy,
  open,
  onOpenChange,
}: {
  policy: typeof policies[0];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const Icon = policy.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-primary" />
            {policy.title}
          </DialogTitle>
          <DialogDescription>{policy.description}</DialogDescription>
        </DialogHeader>
        <div className="prose prose-sm dark:prose-invert max-w-none">
          <div className="text-sm text-muted-foreground whitespace-pre-line">
            {policy.content.split('\n').map((line, i) => {
              if (line.startsWith('**') && line.endsWith('**')) {
                return (
                  <p key={i} className="font-semibold text-foreground mt-4 mb-2">
                    {line.replace(/\*\*/g, '')}
                  </p>
                );
              }
              if (line.startsWith('- ')) {
                return (
                  <p key={i} className="ml-4 my-1">
                    {line}
                  </p>
                );
              }
              if (/^\d+\./.test(line)) {
                return (
                  <p key={i} className="ml-4 my-1">
                    {line}
                  </p>
                );
              }
              return line.trim() ? <p key={i} className="my-1">{line}</p> : null;
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Policy links component for checkout footer
 * Shows return policy, shipping policy, and guarantee badge
 */
export function PolicyLinks({ className, inline = false, useModals = true }: PolicyLinksProps) {
  const [openModal, setOpenModal] = useState<string | null>(null);

  const handlePolicyClick = (policyId: string, e: React.MouseEvent) => {
    if (useModals) {
      e.preventDefault();
      setOpenModal(policyId);
    }
  };

  return (
    <>
      <div
        className={cn(
          inline ? 'flex flex-wrap items-center gap-3' : 'space-y-2',
          className
        )}
      >
        {policies.map((policy) => {
          const Icon = policy.icon;
          return (
            <Link
              key={policy.id}
              href={policy.href}
              onClick={(e) => handlePolicyClick(policy.id, e)}
              className={cn(
                'group flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors',
                !inline && 'py-1'
              )}
              target={useModals ? undefined : '_blank'}
              rel={useModals ? undefined : 'noopener noreferrer'}
            >
              <Icon className="h-3 w-3" />
              <span>{inline ? policy.shortTitle : policy.title}</span>
              <ChevronRight className="h-3 w-3 opacity-0 -ml-1 group-hover:opacity-100 group-hover:ml-0 transition-all" />
            </Link>
          );
        })}
      </div>

      {/* Modals */}
      {useModals &&
        policies.map((policy) => (
          <PolicyModal
            key={policy.id}
            policy={policy}
            open={openModal === policy.id}
            onOpenChange={(open) => setOpenModal(open ? policy.id : null)}
          />
        ))}
    </>
  );
}

/**
 * Money-back guarantee badge component
 */
export function MoneyBackGuarantee({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 p-2 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg',
        className
      )}
    >
      <div className="flex items-center justify-center h-8 w-8 bg-green-100 dark:bg-green-900 rounded-full">
        <ShieldCheck className="h-4 w-4 text-green-600 dark:text-green-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-green-700 dark:text-green-300">
          Hoàn tiền 100%
        </p>
        <p className="text-[10px] text-green-600 dark:text-green-400">
          Nếu không hài lòng
        </p>
      </div>
    </div>
  );
}

/**
 * Compact policy badges for tight spaces
 */
export function PolicyBadges({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      <span className={cn(badgeClasses("outline"), "text-[10px] gap-1 py-0.5")}>
        <RotateCcw className="h-2.5 w-2.5" />
        30 ngày đổi trả
      </span>
      <span className={cn(badgeClasses("outline"), "text-[10px] gap-1 py-0.5")}>
        <ShieldCheck className="h-2.5 w-2.5" />
        Hàng chính hãng
      </span>
    </div>
  );
}
