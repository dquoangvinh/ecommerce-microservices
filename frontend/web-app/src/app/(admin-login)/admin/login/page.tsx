'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import { Loader2, Shield, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

/**
 * Admin Login Page
 *
 * Follows the industry-standard pattern (Shopify, Magento, PrestaShop):
 * - Login page lives UNDER /admin path: /admin/login
 * - Single-vendor: only ADMIN role
 * - Authentication via Keycloak SSO (OAuth2/OIDC)
 * - 2FA: Enforced via Keycloak Required Actions
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const [isLoading, setIsLoading] = useState(false);
  const callbackUrl = searchParams.get('callbackUrl') || '/admin/dashboard';
  const error = searchParams.get('error');

  // If already authenticated with admin role, redirect to dashboard
  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      const roles = (session as { roles?: string[] })?.roles || [];
      if (
        roles.includes('ADMIN') ||
        roles.includes('ROLE_ADMIN')
      ) {
        router.push('/admin/dashboard');
      }
    }
  }, [status, session, router]);

  // Show error from OAuth callback
  useEffect(() => {
    if (error) {
      const errorMessages: Record<string, string> = {
        OAuthSignin: 'Không thể bắt đầu xác thực SSO',
        OAuthCallback: 'Xác thực SSO thất bại',
        OAuthCreateAccount: 'Không thể tạo tài khoản từ SSO',
        Callback: 'Xác thực thất bại',
        AccessDenied: 'Truy cập bị từ chối. Bạn không có quyền truy cập.',
        Configuration: 'Lỗi cấu hình máy chủ. Vui lòng liên hệ quản trị viên.',
      };
      toast.error(errorMessages[error] || 'Xác thực thất bại. Vui lòng thử lại.');
    }
  }, [error]);

  const handleKeycloakLogin = async () => {
    setIsLoading(true);
    try {
      await signIn('keycloak', {
        callbackUrl,
        redirect: true,
      });
    } catch {
      toast.error('Không thể kết nối đến máy chủ xác thực');
      setIsLoading(false);
    }
  };

  // Show loading while checking session
  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "w-full max-w-md")}>
          <div className="px-6 py-12">
            <div className="text-center">
              <Loader2 className="h-10 w-10 motion-safe:animate-spin text-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">
                Đang kiểm tra phiên đăng nhập...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "w-full max-w-md")}>
        <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "space-y-1 text-center")}>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <div className={cn("leading-none font-semibold", "text-2xl font-bold")}>Quản trị viên</div>
          <div className="text-muted-foreground text-sm">
            Đăng nhập bằng tài khoản quản trị viên để truy cập trang quản lý
          </div>
        </div>

        <div className="px-6 space-y-4">
          {/* Security Notice */}
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              <strong>Lưu ý bảo mật:</strong> Trang này chỉ dành cho quản trị viên được ủy quyền.
              Mọi hoạt động đăng nhập đều được ghi lại và giám sát.
            </p>
          </div>

          {/* SSO Login Button */}
          <Button
            className="w-full"
            size="lg"
            onClick={handleKeycloakLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="mr-2 h-5 w-5 motion-safe:animate-spin" />
            ) : (
              <Shield className="mr-2 h-5 w-5" />
            )}
            Đăng nhập với SSO
          </Button>

          {/* Help text */}
          <p className="text-center text-sm text-muted-foreground">
            Sử dụng email và mật khẩu quản trị viên để đăng nhập.
            Có thể yêu cầu xác thực hai yếu tố (2FA).
          </p>
        </div>

        <div className={cn("flex items-center px-6", "flex flex-col space-y-4")}>
          {/* Back to main site */}
          <Link
            href="/"
            className="flex items-center justify-center text-sm text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Về trang chủ
          </Link>

          {/* Customer login link */}
          <p className="text-center text-xs text-muted-foreground">
            Không phải quản trị viên?{' '}
            <a href="/api/signin" className="text-primary hover:underline">
              Đăng nhập khách hàng
            </a>
          </p>
        </div>
      </div>

      {/* Environment indicator (dev only) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
          <p className="text-xs text-blue-800 dark:text-blue-200">
            <strong>Dev Mode:</strong> Keycloak at{' '}
            <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">
              localhost:8180
            </code>
            {' | '}Test: <code>admin / Admin@123</code>
          </p>
        </div>
      )}
    </div>
  );
}
