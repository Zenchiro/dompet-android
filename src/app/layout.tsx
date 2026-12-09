import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { FinanceProvider } from "@/components/finance-provider";
import { NativeBridge } from "@/components/native-bridge";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dompet — Personal Finance",
  description:
    "Offline-first personal finance, wallets, budgets, and analytics.",
  icons: {
    icon: [{ url: "/logo.png", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#090d16",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#090d16] text-slate-100 font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
        <FinanceProvider>
          <NativeBridge />
          {children}
        </FinanceProvider>
      </body>
    </html>
  );
}
