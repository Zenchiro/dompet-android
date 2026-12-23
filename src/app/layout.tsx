import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { FinanceProvider } from "@/components/finance-provider";
import { NativeBridge } from "@/components/native-bridge";
import { ParallaxStackProvider } from "@/components/parallax-screen";
import {
  DEFAULT_THEME_ACCENT,
  DEFAULT_THEME_MODE,
  THEME_ACCENT_STORAGE_KEY,
  THEME_MODE_STORAGE_KEY,
} from "@/lib/theme";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
  themeColor: "#F3F4F3",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const THEME_BOOT_SCRIPT = `(function(){try{var m=localStorage.getItem('${THEME_MODE_STORAGE_KEY}');var a=localStorage.getItem('${THEME_ACCENT_STORAGE_KEY}');var el=document.documentElement;if(m==='light'||m==='dark'||m==='amoled'){el.setAttribute('data-mode',m);el.style.colorScheme=m==='light'?'light':'dark';}if(a==='lilac'||a==='sage'||a==='peach'||a==='sky'||a==='rose'){el.setAttribute('data-accent',a);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-mode={DEFAULT_THEME_MODE}
      data-accent={DEFAULT_THEME_ACCENT}
      suppressHydrationWarning
      className={`${nunito.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-canvas text-ink font-sans selection:bg-accent-soft selection:text-accent-ink">
        <FinanceProvider>
          <ParallaxStackProvider>
            <NativeBridge />
            {children}
          </ParallaxStackProvider>
        </FinanceProvider>
      </body>
    </html>
  );
}
