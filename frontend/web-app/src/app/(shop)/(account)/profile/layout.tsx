import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tài khoản',
  description: 'Quản lý thông tin tài khoản của bạn',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
