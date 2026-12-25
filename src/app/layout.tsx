import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/pwa";
import { Providers } from "@/components/providers";
import { getLang, getTheme } from "@/lib/i18n-server";

const inter = Inter({ variable: "--font-sans-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SafeBox",
  description: "Stockage de fichiers privé et sécurisé.",
  applicationName: "SafeBox",
  appleWebApp: { capable: true, title: "SafeBox", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/192", sizes: "192x192", type: "image/png" }], apple: [{ url: "/icons/apple", sizes: "180x180", type: "image/png" }] },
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
        <PwaRegister />
      </body>
    </html>
  );
}
