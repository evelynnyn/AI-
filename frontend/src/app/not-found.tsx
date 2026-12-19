import { PillLink } from "@/components/common/pill-button";

export const metadata = { title: "找不到這個頁面｜星語塔羅" };

/** 404 in the site's own words and theme, with a way back (US-01 AC3). */
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-20 text-center">
      <p className="font-display text-champagne text-sm tracking-[0.35em]">
        404
      </p>
      <h1 className="font-serif-tc text-cream title-glow text-2xl font-bold tracking-[0.12em]">
        找不到這個頁面
      </h1>
      <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
        網址可能打錯了，或這個牌陣已經不存在。回到首頁，重新選一個牌陣吧。
      </p>
      <PillLink href="/">回到首頁</PillLink>
    </div>
  );
}
