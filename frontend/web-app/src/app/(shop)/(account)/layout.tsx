import { ProfileSidebar } from '@/components/profile/profile-sidebar';

/**
 * Shared Account Layout
 *
 * Wraps all account-related pages (profile, orders, notifications)
 * with a persistent sidebar. Next.js keeps this layout mounted when
 * navigating between child pages — only `children` re-renders.
 */
export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6">
      <div className="flex gap-6">
        <ProfileSidebar className="hidden lg:block w-[200px] shrink-0" />
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
