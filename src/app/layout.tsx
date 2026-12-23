import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { getLang, getTheme } from "@/lib/i18n-server";

const inter = Inter({ variable: "--font-sans-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SafeBox",
  description: "Stockage de fichiers privé et sécurisé.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0f0e" },
    { media: "(prefers-color-scheme: light)", color: "#f4f7f6" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, theme] = await Promise.all([getLang(), getTheme()]);
  return (
    <html lang={lang} data-theme={theme} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full">
        <Providers lang={lang} theme={theme}>{children}</Providers>
      </body>
    </html>
  );
}
