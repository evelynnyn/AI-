import type { BaseCard, CardFaceInfo } from "@/lib/tarot/decks";
import { cn } from "@/lib/utils";

interface CardFaceProps {
  card: BaseCard;
  face: CardFaceInfo;
  /** Reversed cards turn the whole face 180 degrees (US-05). */
  reversed?: boolean;
  className?: string;
}

/**
 * Card face (US-16, US-20): every card shares one look, a dark wine card in a champagne
 * frame with its number, symbol and names. There are no illustrations, so nothing is
 * downloaded per card (US-18). Text uses cqw units so the layout scales with the card.
 */
export function CardFace({
  card,
  face,
  reversed = false,
  className,
}: CardFaceProps) {
  return (
    <div
      data-testid="card-face"
      className={cn(
        "@container bg-abyss relative aspect-[7/12] overflow-hidden rounded-[8%/4.7%] shadow-lg shadow-black/50",
        className,
      )}
    >
      <div className={cn("absolute inset-0", reversed && "rotate-180")}>
        <TextFace card={card} face={face} />
      </div>
    </div>
  );
}

/* Inner window x 4.2–65.8, y 4.2–96.6 of 70×120; the frame below uses the same numbers. */
const WINDOW = { left: "6%", top: "3.5%", width: "88%", height: "77%" };

const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}L${cx + r * 0.25} ${cy - r * 0.25}L${cx + r} ${cy}L${cx + r * 0.25} ${cy + r * 0.25}L${cx} ${cy + r}L${cx - r * 0.25} ${cy + r * 0.25}L${cx - r} ${cy}L${cx - r * 0.25} ${cy - r * 0.25}Z`;
const diamond = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`;

/** Champagne line frame: double outer border, inner window, corner diamonds, name sparkles. */
function CardFrame() {
  return (
    <svg
      viewBox="0 0 70 120"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <g className="stroke-champagne fill-none">
        <rect
          x="1.3"
          y="1.3"
          width="67.4"
          height="117.4"
          rx="4.4"
          strokeWidth="0.6"
        />
        <rect
          x="2.7"
          y="2.7"
          width="64.6"
          height="114.6"
          rx="3.2"
          strokeWidth="0.3"
          opacity="0.55"
        />
        <rect x="4.2" y="4.2" width="61.6" height="92.4" strokeWidth="0.55" />
        <rect
          x="5.1"
          y="5.1"
          width="59.8"
          height="90.6"
          strokeWidth="0.25"
          opacity="0.6"
        />
      </g>
      <g className="fill-champagne stroke-abyss" strokeWidth="0.3">
        <path
          d={[
            diamond(4.2, 4.2, 1.5),
            diamond(65.8, 4.2, 1.5),
            diamond(4.2, 96.6, 1.5),
            diamond(65.8, 96.6, 1.5),
            diamond(35, 4.2, 1.1),
          ].join("")}
        />
      </g>
      <g className="fill-champagne">
        <path d={sparkle(9.5, 107, 1.8) + sparkle(60.5, 107, 1.8)} />
      </g>
    </svg>
  );
}

/** Number at the top, symbol in the middle, English name below; Chinese name under the window. */
function TextFace({ card, face }: { card: BaseCard; face: CardFaceInfo }) {
  return (
    <div className="from-surface to-abyss absolute inset-0 bg-linear-to-b">
      <div
        className="absolute flex flex-col items-center justify-between py-[7cqw] text-center"
        style={WINDOW}
      >
        <span className="font-display text-champagne text-[13cqw] leading-none font-semibold tracking-[0.08em]">
          {face.label}
        </span>
        <span className="text-champagne flex flex-1 items-center justify-center">
          {face.iconPaths ? (
            <svg
              viewBox="0 0 24 24"
              className="size-[40cqw]"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.1}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {face.iconPaths.map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
          ) : (
            <span
              className={cn(
                "leading-none whitespace-nowrap",
                // "10♠" is wider than "7♠" or a single glyph, so it gets a smaller size.
                (face.symbol?.replace(/︎/g, "").length ?? 0) > 2
                  ? "text-[27cqw]"
                  : "text-[34cqw]",
              )}
            >
              {face.symbol}
            </span>
          )}
        </span>
        <span className="font-display text-muted-foreground text-[8cqw] leading-tight italic">
          {card.nameEn}
        </span>
      </div>
      <CardFrame />
      <div className="absolute inset-x-[10%] top-[81%] bottom-[3%] flex items-center justify-center">
        <span className="font-serif-tc text-cream text-[11.5cqw] leading-none font-bold tracking-[0.12em] whitespace-nowrap">
          {card.nameZh}
        </span>
      </div>
    </div>
  );
}
