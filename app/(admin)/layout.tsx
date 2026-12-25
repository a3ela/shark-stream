import type { Metadata } from "next";
import { ThemeProvider } from "@/providers/theme-provider";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/auth";
import AdminSidebar from "@/components/admin/sidebar";
import ThemeBootstrap from "@/components/theme-bootstrap";
import "../globals.css";


export const metadata: Metadata = {
  title: {
    template: "%s | Shark Stream Admin",
    default: "Admin | Shark Stream",
  },
  description: "Shark Stream Admin Dashboard",
};

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/signin");
  }

  const role = (session.user as { role?: string }).role;

  if (role !== "admin") {
    redirect("/");
  }

  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head><ThemeBootstrap /></head>
      <body className="min-h-full font-sans bg-[var(--bg-primary)]">
      <div className="min-h-full">
        <ThemeProvider>
          <div className="admin-layout">
            <AdminSidebar />
            <div className="admin-main">
              <div className="admin-content">{children}</div>
            </div>
          </div>
        </ThemeProvider>
      </div></body></html>
  );
}
