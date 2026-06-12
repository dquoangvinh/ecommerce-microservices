import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { AdminBreadcrumb } from '@/components/admin/admin-breadcrumb';

/**
 * Admin Layout
 *
 * Protects all admin routes and requires:
 * 1. Authentication via Keycloak SSO
 * 2. Admin role
 *
 * Redirects to /admin/login if not authenticated
 * Redirects to /unauthorized if no admin role
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // Must be authenticated
  if (!session) {
    redirect('/admin/login');
  }

  // Check for admin or staff role
  // Roles can come from different sources depending on Keycloak configuration
  const user = session.user as any;
  const roles: string[] = user?.roles || session?.roles || [];

  const hasAdminAccess = roles.some((role: string) =>
    ['ADMIN', 'STAFF', 'ROLE_ADMIN', 'ROLE_STAFF', 'admin', 'staff'].includes(role)
  );

  if (!hasAdminAccess) {
    redirect('/unauthorized');
  }

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <AdminSidebar user={user} />
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-[orientation=vertical]:h-4"
            />
            <AdminBreadcrumb />
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
