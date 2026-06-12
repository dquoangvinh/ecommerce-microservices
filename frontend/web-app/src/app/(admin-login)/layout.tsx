/**
 * Admin Login Layout
 *
 * Minimal layout for the admin login page.
 * No sidebar/header — just a clean, centered layout.
 */
export default function AdminLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      {children}
    </div>
  );
}
