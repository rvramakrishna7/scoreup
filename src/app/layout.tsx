import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Montserrat } from "next/font/google";
import Link from "next/link";
import { DemoChip } from "@/components/DemoChip";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { pageMetadata, siteUrl } from "@/config/site";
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

// PRD F10: absolute share URLs need the site's origin; each page sets its own tags (site.ts).
export const metadata: Metadata = {
  metadataBase: siteUrl(process.env),
  ...pageMetadata("/"),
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
          <Link href="/" className="text-xl font-black tracking-tight">
            Score<span className="text-lime">Up</span>
          </Link>
          <div className="flex items-center gap-6">
            <Nav />
            <DemoChip />
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
