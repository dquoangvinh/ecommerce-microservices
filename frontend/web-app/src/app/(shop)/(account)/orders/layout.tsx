import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Đơn hàng của tôi',
  description: 'Xem lịch sử và trạng thái đơn hàng',
  robots: {
    index: false,
    follow: false,
  },
};

export default function OrdersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
