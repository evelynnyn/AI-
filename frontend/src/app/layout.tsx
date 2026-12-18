import type { Metadata, Viewport } from "next";

import { CardBackSprite } from "@/components/card/card-back-sprite";
import { StarField } from "@/components/common/star-field";
import { UsageTracker } from "@/components/common/usage-tracker";
import { SiteHeader } from "@/components/site-header";

// Fonts are installed from npm (Fontsource) and served by the site itself, so building
// never depends on reaching Google Fonts. Headings: Cormorant Garamond for Latin, Noto Serif TC
// for Chinese; body: Noto Sans TC. The family names are set in globals.css.
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/noto-serif-tc/500.css";
import "@fontsource/noto-serif-tc/700.css";
import "@fontsource/noto-sans-tc/400.css";
import "@fontsource/noto-sans-tc/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "星語塔羅 · 線上塔羅占卜",
  description: "靜心提問、親手洗牌與抽牌，聆聽解讀師為你說說牌裡的故事。",
};

export const viewport: Viewport = {
  themeColor: "#1e0a10", // same as --abyss; meta tags cannot read CSS variables
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant-TW" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <CardBackSprite />
        <StarField />
        <UsageTracker />
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16">
          {children}
        </main>
      </body>
    </html>
  );
}
