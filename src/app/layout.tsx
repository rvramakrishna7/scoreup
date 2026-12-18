import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Montserrat } from "next/font/google";
import { brand } from "@/config/brand";
import { HydrationMarker } from "./hydration-marker";
import "./globals.css";

// Self-hosted by next/font at build time: no request to Google at runtime.
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: `${brand.name} · ${brand.chip}`, template: `%s · ${brand.name}` },
  description: brand.description,
};

export const viewport: Viewport = {
  themeColor: "#100F0F",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${montserrat.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <HydrationMarker />
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <span className="text-xl font-black tracking-tight">
            Score<span className="text-lime">Up</span>
          </span>
          <span
            data-testid="demo-chip"
            className="rounded-full bg-lime px-3 py-1 text-xs font-bold whitespace-nowrap text-ink"
          >
            {brand.chip}
          </span>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-center text-xs text-muted sm:px-6">
          {brand.footer}
        </footer>
      </body>
    </html>
  );
}
