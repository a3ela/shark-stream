import { ThemeProvider } from "@/providers/theme-provider";
import "../globals.css";


export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className="h-full antialiased"><body className="min-h-full font-sans bg-[var(--bg-primary)]"><ThemeProvider>{children}</ThemeProvider></body></html>;
}
