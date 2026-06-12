import Link from 'next/link';
import { ChevronLeft, PackageX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ProductNotFound() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-md mx-auto text-center">
        <PackageX className="h-16 w-16 mx-auto text-muted-foreground mb-6" />
        <h1 className="text-2xl font-bold mb-2">Không tìm thấy sản phẩm</h1>
        <p className="text-muted-foreground mb-6">
          Sản phẩm bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.
        </p>
        <Link href="/products">
          <Button>
            <ChevronLeft className="h-4 w-4 mr-2" />
            Quay lại danh sách sản phẩm
          </Button>
        </Link>
      </div>
    </div>
  );
}
