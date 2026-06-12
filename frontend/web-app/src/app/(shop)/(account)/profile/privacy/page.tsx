'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  Lock,
  Eye,
  Download,
  Trash2,
  Loader2,
  FileText,
  Shield,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

interface PrivacySettings {
  marketingEmails: boolean;
  orderUpdates: boolean;
  promotionalNotifications: boolean;
  productRecommendations: boolean;
  analyticsTracking: boolean;
}

export default function PrivacyPage() {
  const { status } = useSession();
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [settings, setSettings] = useState<PrivacySettings>({
    marketingEmails: true,
    orderUpdates: true,
    promotionalNotifications: false,
    productRecommendations: true,
    analyticsTracking: true,
  });

  const handleSettingChange = async (
    key: keyof PrivacySettings,
    value: boolean
  ) => {
    const previousSettings = { ...settings };
    setSettings((prev) => ({ ...prev, [key]: value }));

    try {
      const response = await fetch('/api/user/privacy-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      });

      if (!response.ok) {
        // Rollback on error
        setSettings(previousSettings);
        toast.error('Không thể cập nhật cài đặt');
      }
    } catch {
      setSettings(previousSettings);
      toast.error('Không thể kết nối máy chủ');
    }
  };

  const handleExportData = async () => {
    setIsExporting(true);

    try {
      const response = await fetch('/api/user/export-data', {
        method: 'POST',
      });

      if (!response.ok) {
        toast.error('Không thể xuất dữ liệu');
        return;
      }

      toast.success(
        'Yêu cầu xuất dữ liệu đã được gửi. Bạn sẽ nhận được email khi dữ liệu sẵn sàng.'
      );
    } catch {
      toast.error('Không thể kết nối máy chủ');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);

    try {
      const response = await fetch('/api/user/account', {
        method: 'DELETE',
      });

      if (!response.ok) {
        toast.error('Không thể xóa tài khoản');
        return;
      }

      toast.success('Tài khoản sẽ được xóa trong vòng 30 ngày');
      // Redirect to homepage after a delay
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch {
      toast.error('Không thể kết nối máy chủ');
    } finally {
      setIsDeleting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="container max-w-3xl py-8">
        <Skeleton className="h-6 w-32 mb-6" />
        <div className="space-y-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-3xl py-8">
      {/* Back link */}
      <div className="mb-6">
        <Link
          href="/profile"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại hồ sơ
        </Link>
      </div>

      <div className="space-y-6">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Lock className="h-6 w-6" />
            Quyền riêng tư
          </h1>
          <p className="text-muted-foreground mt-1">
            Quản lý cài đặt quyền riêng tư và dữ liệu của bạn
          </p>
        </div>

        {/* Communication Preferences */}
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
            <div className={cn("leading-none font-semibold", "flex items-center gap-2")}>
              <Eye className="h-5 w-5" />
              Tùy chọn liên lạc
            </div>
            <div className="text-muted-foreground text-sm">
              Chọn cách bạn muốn nhận thông tin từ chúng tôi
            </div>
          </div>
          <div className="px-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium" htmlFor="order-updates">Cập nhật đơn hàng</label>
                <p className="text-sm text-muted-foreground">
                  Nhận thông báo về trạng thái đơn hàng qua email
                </p>
              </div>
              <Switch
                id="order-updates"
                checked={settings.orderUpdates}
                onCheckedChange={(value: boolean) =>
                  handleSettingChange('orderUpdates', value)
                }
              />
            </div>

            <hr className="border-border" />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium" htmlFor="marketing-emails">Email marketing</label>
                <p className="text-sm text-muted-foreground">
                  Nhận email về sản phẩm mới, ưu đãi và tin tức
                </p>
              </div>
              <Switch
                id="marketing-emails"
                checked={settings.marketingEmails}
                onCheckedChange={(value: boolean) =>
                  handleSettingChange('marketingEmails', value)
                }
              />
            </div>

            <hr className="border-border" />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium" htmlFor="promotional-notifications">
                  Thông báo khuyến mãi
                </label>
                <p className="text-sm text-muted-foreground">
                  Nhận thông báo về các chương trình khuyến mãi
                </p>
              </div>
              <Switch
                id="promotional-notifications"
                checked={settings.promotionalNotifications}
                onCheckedChange={(value: boolean) =>
                  handleSettingChange('promotionalNotifications', value)
                }
              />
            </div>

            <hr className="border-border" />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium" htmlFor="product-recommendations">
                  Gợi ý sản phẩm
                </label>
                <p className="text-sm text-muted-foreground">
                  Nhận gợi ý sản phẩm dựa trên lịch sử mua hàng
                </p>
              </div>
              <Switch
                id="product-recommendations"
                checked={settings.productRecommendations}
                onCheckedChange={(value: boolean) =>
                  handleSettingChange('productRecommendations', value)
                }
              />
            </div>
          </div>
        </div>

        {/* Data & Analytics */}
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
            <div className={cn("leading-none font-semibold", "flex items-center gap-2")}>
              <Shield className="h-5 w-5" />
              Dữ liệu & Phân tích
            </div>
            <div className="text-muted-foreground text-sm">
              Kiểm soát cách dữ liệu của bạn được sử dụng
            </div>
          </div>
          <div className="px-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium" htmlFor="analytics-tracking">Theo dõi phân tích</label>
                <p className="text-sm text-muted-foreground">
                  Cho phép thu thập dữ liệu để cải thiện trải nghiệm người dùng
                </p>
              </div>
              <Switch
                id="analytics-tracking"
                checked={settings.analyticsTracking}
                onCheckedChange={(value: boolean) =>
                  handleSettingChange('analyticsTracking', value)
                }
              />
            </div>
          </div>
        </div>

        {/* Data Management */}
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
            <div className={cn("leading-none font-semibold", "flex items-center gap-2")}>
              <FileText className="h-5 w-5" />
              Quản lý dữ liệu
            </div>
            <div className="text-muted-foreground text-sm">
              Tải xuống hoặc xóa dữ liệu tài khoản của bạn
            </div>
          </div>
          <div className="px-6 space-y-6">
            {/* Export Data */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="font-medium">Xuất dữ liệu</p>
                <p className="text-sm text-muted-foreground">
                  Tải xuống bản sao dữ liệu cá nhân của bạn
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleExportData}
                disabled={isExporting}
              >
                {isExporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Xuất dữ liệu
              </Button>
            </div>

            <hr className="border-border" />

            {/* Delete Account */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="font-medium text-destructive">Xóa tài khoản</p>
                <p className="text-sm text-muted-foreground">
                  Xóa vĩnh viễn tài khoản và tất cả dữ liệu của bạn
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={isDeleting}>
                    {isDeleting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="mr-2 h-4 w-4" />
                    )}
                    Xóa tài khoản
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Xác nhận xóa tài khoản</AlertDialogTitle>
                    <AlertDialogDescription className="space-y-2">
                      <p>
                        Bạn có chắc chắn muốn xóa tài khoản? Hành động này
                        <strong> không thể hoàn tác</strong>.
                      </p>
                      <ul className="list-disc list-inside text-sm space-y-1 mt-2">
                        <li>Tất cả dữ liệu cá nhân sẽ bị xóa</li>
                        <li>Lịch sử đơn hàng sẽ bị ẩn danh</li>
                        <li>Bạn sẽ mất quyền truy cập vào các đơn hàng đang xử lý</li>
                        <li>Tài khoản sẽ bị xóa sau 30 ngày</li>
                      </ul>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Hủy</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Xóa tài khoản
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>

        {/* Legal Documents */}
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
            <div className="leading-none font-semibold">Tài liệu pháp lý</div>
          </div>
          <div className="px-6 space-y-3">
            <Link
              href="/terms"
              className="flex items-center justify-between py-2 hover:underline"
            >
              <span>Điều khoản sử dụng</span>
              <ArrowLeft className="h-4 w-4 rotate-180" />
            </Link>
            <hr className="border-border" />
            <Link
              href="/privacy-policy"
              className="flex items-center justify-between py-2 hover:underline"
            >
              <span>Chính sách quyền riêng tư</span>
              <ArrowLeft className="h-4 w-4 rotate-180" />
            </Link>
            <hr className="border-border" />
            <Link
              href="/cookie-policy"
              className="flex items-center justify-between py-2 hover:underline"
            >
              <span>Chính sách cookie</span>
              <ArrowLeft className="h-4 w-4 rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
