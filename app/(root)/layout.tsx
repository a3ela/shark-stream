import type { Metadata } from "next";
import { ThemeProvider } from "@/providers/theme-provider";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import SharkAIChat from "@/components/sites/shark-ai-chat";
import ThemeBootstrap from "@/components/theme-bootstrap";
import "../globals.css";


export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://sharkstream.lol"),
  title: { template: "%s | Shark Stream", default: "Shark Stream — Streaming Site Directory" },
  description: "A curated directory for discovering streaming sites across the web.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Shark Stream", title: "Shark Stream", description: "A curated directory for discovering streaming sites across the web." },
  twitter: { card: "summary", title: "Shark Stream", description: "A curated directory for discovering streaming sites across the web." },
};

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head><ThemeBootstrap /></head>
      <body className="min-h-full flex flex-col font-sans bg-[var(--bg-primary)]">
        <ThemeProvider>
          <Navbar />
          <main className="flex-1 relative z-10 pb-20 md:pb-0">{children}</main>
          <Footer />
          <SharkAIChat />
        </ThemeProvider>
      </body>
    </html>
  );
}
