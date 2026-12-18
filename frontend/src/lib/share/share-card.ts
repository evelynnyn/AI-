import type {
  BaseCard,
  CardFaceInfo,
  Deck,
  ReadingItem,
} from "@/lib/tarot/decks";
import type { Spread } from "@/lib/tarot/spreads";

/** Instagram story size, 9:16 (US-26 AC1). */
export const SHARE_WIDTH = 1080;
export const SHARE_HEIGHT = 1920;

export interface ShareCard {
  nameZh: string;
  nameEn: string;
  face: CardFaceInfo;
  reversed: boolean;
  /** "今日指引 · 正位"; Lenormand cards have no orientation. */
  caption: string;
}

/**
 * What goes on the image. The user's question is deliberately not part of it (US-26 AC2),
 * and the sentence comes from the rule-based summary, not the AI reading, which often
 * repeats the question.
 */
export interface ShareCardModel {
  title: string;
  spreadName: string;
  date: string;
  columns: number;
  cards: ShareCard[];
  line: string;
}

const dateFormat = new Intl.DateTimeFormat("zh-TW", {
  dateStyle: "long",
  timeZone: "Asia/Taipei",
});

export function buildShareCard({
  spread,
  deck,
  items,
  summary,
  createdAt,
}: {
  spread: Spread;
  deck: Deck;
  items: ReadingItem<BaseCard>[];
  summary: string[];
  createdAt: string;
}): ShareCardModel {
  return {
    title: "星語塔羅",
    spreadName: `${spread.nameZh} · ${spread.nameEn}`,
    date: dateFormat.format(new Date(createdAt)),
    columns: spread.columns ?? items.length,
    cards: items.map(({ card, orientation, position }) => {
      const reversed = deck.supportsReversed && orientation === "reversed";
      return {
        nameZh: card.nameZh,
        nameEn: card.nameEn,
        face: deck.getFaceInfo(card),
        reversed,
        caption: deck.supportsReversed
          ? `${position.label} · ${reversed ? "逆位" : "正位"}`
          : position.label,
      };
    }),
    line: summary[summary.length - 1] ?? "",
  };
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

export interface ShareTheme {
  abyss: string;
  surface: string;
  champagne: string;
  cream: string;
  muted: string;
  serif: string;
  display: string;
}

/** Only for environments without the site's CSS (tests); the page reads globals.css. */
const FALLBACK_THEME: ShareTheme = {
  abyss: "#1e0a10",
  surface: "#3a1220",
  champagne: "#c9a96e",
  cream: "#f2e6d8",
  muted: "#bfa98f",
  serif: "serif",
  display: "serif",
};

/** Colors and fonts from the design tokens in globals.css. */
export function readTheme(): ShareTheme {
  if (typeof document === "undefined") return FALLBACK_THEME;
  const style = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    abyss: get("--abyss", FALLBACK_THEME.abyss),
    surface: get("--surface", FALLBACK_THEME.surface),
    champagne: get("--champagne", FALLBACK_THEME.champagne),
    cream: get("--cream", FALLBACK_THEME.cream),
    muted: get("--muted-foreground", FALLBACK_THEME.muted),
    serif: `${get("--font-noto-serif-tc", "")}, serif`.replace(/^, /, ""),
    display: `${get("--font-cormorant", "")}, serif`.replace(/^, /, ""),
  };
}

type Ctx = CanvasRenderingContext2D;

const MARGIN = 120;
const CARDS_TOP = 400;
const CARDS_BOTTOM = 1380;
const CAPTION_SPACE = 90;
const GAP = 36;

function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Break text into lines that fit `width`, one character at a time (Chinese has no spaces). */
export function wrapText(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (line && ctx.measureText(line + char).width > width) {
      lines.push(line);
      line = char;
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The same face as CardFace: dark wine card, champagne frame, number, symbol and names. */
function drawCard(
  ctx: Ctx,
  card: ShareCard,
  x: number,
  y: number,
  w: number,
  theme: ShareTheme,
) {
  const h = (w * 12) / 7;
  ctx.save();
  if (card.reversed) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, theme.surface);
  fill.addColorStop(1, theme.abyss);
  roundRect(ctx, x, y, w, h, w * 0.08);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = theme.champagne;
  ctx.lineWidth = Math.max(2, w * 0.012);
  ctx.stroke();
  // Inner window, as in the card face's frame (x 6%–94%, y 3.5%–80.5%).
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.strokeRect(x + w * 0.06, y + h * 0.035, w * 0.88, h * 0.77);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.champagne;
  ctx.font = `600 ${Math.round(w * 0.13)}px ${theme.display}`;
  ctx.fillText(card.face.label, x + w / 2, y + h * 0.11);

  const cx = x + w / 2;
  const cy = y + h * 0.42;
  if (card.face.iconPaths && typeof Path2D !== "undefined") {
    const size = w * 0.4;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 24, size / 24);
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const d of card.face.iconPaths) ctx.stroke(new Path2D(d));
    ctx.restore();
  } else if (card.face.symbol) {
    const symbol = card.face.symbol.replace(/︎/g, "");
    ctx.font = `${Math.round(w * (symbol.length > 2 ? 0.27 : 0.34))}px ${theme.serif}`;
    ctx.fillText(card.face.symbol, cx, cy);
  }

  ctx.fillStyle = theme.muted;
  ctx.font = `italic ${Math.round(w * 0.08)}px ${theme.display}`;
  ctx.fillText(card.nameEn, cx, y + h * 0.72, w * 0.84);

  ctx.fillStyle = theme.cream;
  ctx.font = `700 ${Math.round(w * 0.115)}px ${theme.serif}`;
  ctx.fillText(card.nameZh, cx, y + h * 0.9, w * 0.84);
  ctx.restore();
}

/** Draw the whole image; only text and shapes, so nothing can fail to load (US-26 AC3). */
export function drawShareCard(
  ctx: Ctx,
  model: ShareCardModel,
  theme: ShareTheme = FALLBACK_THEME,
) {
  const W = SHARE_WIDTH;
  const H = SHARE_HEIGHT;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.surface);
  bg.addColorStop(1, theme.abyss);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = theme.champagne;
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 1;
  ctx.strokeRect(54, 54, W - 108, H - 108);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.champagne;
  ctx.font = `700 68px ${theme.serif}`;
  ctx.fillText(`✦ ${model.title} ✦`, W / 2, 170);
  ctx.fillStyle = theme.cream;
  ctx.font = `500 40px ${theme.serif}`;
  ctx.fillText(model.spreadName, W / 2, 260, W - 2 * MARGIN);
  ctx.fillStyle = theme.muted;
  ctx.font = `30px ${theme.serif}`;
  ctx.fillText(model.date, W / 2, 320);

  // Cards in the spread's grid, as large as the space allows.
  const n = model.cards.length;
  const cols = Math.max(1, Math.min(model.columns, n));
  const rows = Math.ceil(n / cols);
  const byWidth = (W - 2 * MARGIN - (cols - 1) * GAP) / cols;
  const byHeight =
    (((CARDS_BOTTOM - CARDS_TOP) / rows - CAPTION_SPACE) * 7) / 12;
  const cardW = Math.min(byWidth, byHeight, 380);
  const cardH = (cardW * 12) / 7;
  const cellH = cardH + CAPTION_SPACE;
  const top = CARDS_TOP + (CARDS_BOTTOM - CARDS_TOP - rows * cellH) / 2;

  model.cards.forEach((card, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const rowW = inRow * cardW + (inRow - 1) * GAP;
    const x = (W - rowW) / 2 + (i % cols) * (cardW + GAP);
    const y = top + row * cellH;
    drawCard(ctx, card, x, y, cardW, theme);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.champagne;
    ctx.font = `${Math.round(Math.min(30, cardW * 0.17))}px ${theme.serif}`;
    ctx.fillText(card.caption, x + cardW / 2, y + cardH + 40, cardW + GAP);
  });

  // One sentence of the reading, up to four lines.
  ctx.fillStyle = theme.cream;
  ctx.font = `40px ${theme.serif}`;
  let lines = wrapText(ctx, model.line, W - 2 * MARGIN);
  if (lines.length > 4)
    lines = [...lines.slice(0, 3), `${lines[3].slice(0, -1)}…`];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 1480 + i * 62));

  ctx.fillStyle = theme.muted;
  ctx.font = `28px ${theme.serif}`;
  ctx.fillText("塔羅是自我覺察的鏡子，而非命定的答案。", W / 2, H - 130);
}

/** Load the font pieces the text needs; canvas does not wait for web fonts. */
async function loadFonts(model: ShareCardModel, theme: ShareTheme) {
  if (typeof document === "undefined" || !document.fonts) return;
  const text = [
    model.title,
    model.spreadName,
    model.date,
    model.line,
    "塔羅是自我覺察的鏡子，而非命定的答案。✦",
    ...model.cards.flatMap((c) => [c.nameZh, c.caption]),
  ].join("");
  try {
    await Promise.all([
      document.fonts.load(`700 40px ${theme.serif}`, text),
      document.fonts.load(`500 40px ${theme.serif}`, text),
      document.fonts.load(`italic 40px ${theme.display}`, "abc"),
    ]);
  } catch {
    // Fallback fonts are fine.
  }
}

export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: "2d"): Ctx | null;
  toBlob(callback: (blob: Blob | null) => void, type?: string): void;
}

/** Render the 1080×1920 PNG (US-26 AC1). */
export async function renderShareImage(
  model: ShareCardModel,
  createCanvas: () => CanvasLike = () => document.createElement("canvas"),
): Promise<Blob> {
  const theme = readTheme();
  await loadFonts(model, theme);
  const canvas = createCanvas();
  canvas.width = SHARE_WIDTH;
  canvas.height = SHARE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("這個瀏覽器無法製作圖片");
  drawShareCard(ctx, model, theme);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("圖片製作失敗"))),
      "image/png",
    ),
  );
}

// ---------------------------------------------------------------------------
// Sharing
// ---------------------------------------------------------------------------

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type ShareNavigator = Pick<Navigator, "share"> & {
  canShare?: Navigator["canShare"];
};

/**
 * The system share sheet where the browser can share files (phones); a download
 * otherwise (US-26 AC4). Closing the sheet is not an error.
 */
export async function shareOrDownload(
  blob: Blob,
  filename: string,
  nav: ShareNavigator | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator,
): Promise<"shared" | "cancelled" | "downloaded"> {
  const file = new File([blob], filename, { type: "image/png" });
  if (nav?.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "星語塔羅" });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError")
        return "cancelled";
      // Other failures (no permission, unsupported type): fall back to a download.
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}
