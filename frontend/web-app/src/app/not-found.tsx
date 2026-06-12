import Link from 'next/link';
import { Metadata } from 'next';
import { Search, Home, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { TrendingProducts } from '@/components/recommendations';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang',
  description: 'Trang bạn đang tìm kiếm không tồn tại hoặc đã bị di chuyển.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <div className="container mx-auto px-4 py-16 min-h-[60vh] flex items-center justify-center">
      <div className="max-w-lg text-center">
        {/* 404 Illustration */}
        <div className="mb-8">
          <div className="text-9xl font-bold text-muted-foreground/20 select-none">
            404
          </div>
        </div>

        {/* Error Message */}
        <h1 className="text-3xl font-bold mb-4">Không tìm thấy trang</h1>
        <p className="text-muted-foreground mb-8">
          Xin lỗi, trang bạn đang tìm kiếm không tồn tại, đã bị xóa hoặc tạm
          thời không khả dụng.
        </p>

        {/* Quick Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
          <Link href="/">
            <Button size="lg" className="w-full sm:w-auto">
              <Home className="h-4 w-4 mr-2" aria-hidden="true" />
              Về trang chủ
            </Button>
          </Link>
          <Link href="/products">
            <Button variant="outline" size="lg" className="w-full sm:w-auto">
              <ShoppingBag className="h-4 w-4 mr-2" aria-hidden="true" />
              Xem sản phẩm
            </Button>
          </Link>
        </div>

        {/* Search Suggestion */}
        <div className="p-6 bg-muted/50 rounded-lg">
          <h2 className="font-semibold mb-2 flex items-center justify-center gap-2">
            <Search className="h-4 w-4" aria-hidden="true" />
            Bạn có thể thử:
          </h2>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>Kiểm tra lại địa chỉ URL</li>
            <li>Sử dụng thanh tìm kiếm để tìm sản phẩm</li>
            <li>Quay lại trang trước đó</li>
          </ul>
        </div>

        {/* Help Text */}
        <p className="mt-8 text-sm text-muted-foreground">
          Nếu bạn nghĩ đây là lỗi, vui lòng{' '}
          <Link href="/contact" className="text-primary hover:underline">
            liên hệ với chúng tôi
          </Link>
        </p>
      </div>
        </div>

        {/* Trending products to keep user engaged */}
        <div className="container mx-auto px-4 pb-16">
          <TrendingProducts />
        </div>
      </main>
      <Footer />
    </div>
  );
}
