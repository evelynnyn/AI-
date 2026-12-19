import { describe, expect, it } from "vitest";

import {
  cardName,
  findCard,
  lenormandDeck,
  tarotDeck,
  type LenormandCard,
  type ReadingItem,
  type TarotCard,
} from "./decks";
import { SPREADS } from "./spreads";

const tarot = (id: string) => findCard("tarot", id) as TarotCard;
const lenormand = (id: string) => findCard("lenormand", id) as LenormandCard;

describe("tarot deck", () => {
  it("US-06 AC1: meaning and keywords follow the orientation", () => {
    const fool = tarot("fool");

    expect(tarotDeck.getInterpretation(fool, "upright").keywords).toEqual(
      fool.uprightKeywords,
    );
    expect(tarotDeck.getInterpretation(fool, "reversed").meaning).toBe(
      fool.reversedMeaning,
    );
  });

  it("US-18 AC1: no card in either deck points at an image file", () => {
    const cards = [...tarotDeck.cards, ...lenormandDeck.cards];

    expect(cards).toHaveLength(78 + 36);
    expect(cards.filter((c) => "image" in c)).toEqual([]);
  });

  it("US-20 AC1: every tarot card gets a corner label and a symbol", () => {
    expect(tarotDeck.getFaceInfo(tarot("star")).label).toBe("XVII");
    expect(tarotDeck.getFaceInfo(tarot("ace-of-cups")).label).toBe("A");
    for (const card of tarotDeck.cards) {
      const face = tarotDeck.getFaceInfo(card);
      expect(face.label, card.id).not.toBe("");
      expect(face.symbol ?? face.iconPaths, card.id).toBeTruthy();
    }
  });

  it("US-06 AC2 / US-08 AC8: three-card summary tells the past, present and future story", () => {
    const positions = SPREADS.three.positions;
    const items: ReadingItem<TarotCard>[] = [
      { card: tarot("fool"), orientation: "upright", position: positions[0] },
      { card: tarot("tower"), orientation: "reversed", position: positions[1] },
      { card: tarot("star"), orientation: "upright", position: positions[2] },
    ];

    const [story, energy, advice] = tarotDeck.summarize(items);

    expect(story).toContain("回顧過去，「愚者」");
    expect(story).toContain("「高塔」逆位");
    expect(energy).toContain("3 張牌中有 3 張大阿爾克那");
    expect(advice).toContain("最後一張「星星」是正位");
  });

  it("US-06 AC2: a reversed last card is called reversed once, not twice", () => {
    const positions = SPREADS.three.positions;
    const items: ReadingItem<TarotCard>[] = [
      { card: tarot("fool"), orientation: "upright", position: positions[0] },
      { card: tarot("tower"), orientation: "upright", position: positions[1] },
      { card: tarot("star"), orientation: "reversed", position: positions[2] },
    ];

    const advice = tarotDeck.summarize(items).at(-1)!;

    expect(advice).toContain("最後一張「星星」是逆位");
    expect(advice).not.toContain("逆位是逆位");
  });
});

describe("tarot summary wording (R6: locked before splitting summarizeTarot)", () => {
  const item = (
    id: string,
    orientation: "upright" | "reversed",
    position: { id: string; label: string },
  ): ReadingItem<TarotCard> => ({ card: tarot(id), orientation, position });
  const [past, present, future] = SPREADS.three.positions;
  const today = SPREADS.daily.positions[0];

  it("US-06 AC2: one major card, upright", () => {
    expect(tarotDeck.summarize([item("sun", "upright", today)]))
      .toMatchInlineSnapshot(`
      [
        "你抽到了「太陽」，關鍵字是「喜悅、成功」。",
        "這是一張大阿爾克那，代表今天的訊息與較深層的人生課題有關，值得放慢腳步細細體會。",
        "正位的能量流動順暢，今天適合主動出擊，照著牌的提示去行動。",
      ]
    `);
  });

  it("US-06 AC2: one minor card, reversed", () => {
    expect(tarotDeck.summarize([item("five-of-cups", "reversed", today)]))
      .toMatchInlineSnapshot(`
      [
        "你抽到了「聖杯五」逆位，關鍵字是「接受、原諒」。",
        "聖杯牌屬於水元素，提醒你今天把心思放在情感、關係與直覺上。",
        "逆位代表能量受阻或轉向內在。今天不妨先停下來，覺察是什麼讓你卡住了。",
      ]
    `);
  });

  it("US-06 AC2: three minor cards with courts, an ace and two reversed", () => {
    expect(
      tarotDeck.summarize([
        item("ace-of-cups", "upright", past),
        item("queen-of-cups", "reversed", present),
        item("king-of-wands", "reversed", future),
      ]),
    ).toMatchInlineSnapshot(`
      [
        "回顧過去，「聖杯王牌」帶來「新感情、愛」的影響；此刻，「聖杯皇后」逆位點出「情緒依賴、界線模糊」是你正在面對的課題；照目前的方向走下去，未來會遇見「權杖國王」逆位所代表的「專斷、急躁」。",
        "沒有出現大阿爾克那，這件事主要掌握在你自己的日常選擇裡，改變的鑰匙就在你手上。聖杯牌最多（水元素），重點落在情感、關係與直覺。有 2 張逆位牌，能量有些受阻或轉向內在，先處理心裡的卡關，再急著向外推進。出現多張宮廷牌，身邊的人在這件事中扮演重要角色，或你需要展現某種性格特質。出現了王牌，新的種子正在萌芽，留意剛出現的機會。",
        "最後一張「權杖國王」是逆位，若不做調整，眼前的阻礙可能會延續。不妨從「現在」那張牌的課題著手，改變會從那裡開始。",
      ]
    `);
  });

  it("US-06 AC2: positions other than past, present and future, mostly majors", () => {
    expect(
      tarotDeck.summarize([
        item("magician", "upright", { id: "a", label: "現況" }),
        item("star", "upright", { id: "b", label: "阻礙" }),
        item("two-of-swords", "upright", { id: "c", label: "建議" }),
        item("wheel-of-fortune", "upright", { id: "d", label: "結果" }),
      ]),
    ).toMatchInlineSnapshot(`
      [
        "「現況」是「魔術師」（創造、意志）；「阻礙」是「星星」（希望、療癒）；「建議」是「寶劍二」（僵局、抉擇）；「結果」是「命運之輪」（轉變、週期）。",
        "4 張牌中有 3 張大阿爾克那，這件事牽涉人生的重要課題，背後有比你想像更大的力量在推動，順勢而為會比硬碰硬更有效。全部都是正位，能量流動順暢，是向外行動、推進計畫的好時機。",
        "最後一張「命運之輪」是正位，整體走向是開展的，順著現在的節奏前進即可。",
      ]
    `);
  });
});

describe("Lenormand deck", () => {
  it("US-08 AC9: three-card line reads like a sentence", () => {
    const positions = SPREADS["lenormand-three"].positions;
    const items = ["rider", "clover", "ship"].map((id, i) => ({
      card: lenormand(id),
      orientation: "upright" as const,
      position: positions[i],
    }));

    const [sentence, core] = lenormandDeck.summarize(items);

    expect(sentence).toContain("以「騎士」");
    expect(core).toContain("中間的「幸運草」是整件事的重心");
  });

  it("US-08 AC9: nine-box summary starts from the centre card", () => {
    const positions = SPREADS["lenormand-nine"].positions;
    const items = lenormandDeck.cards.slice(0, 9).map((card, i) => ({
      card,
      orientation: "upright" as const,
      position: positions[i],
    }));

    expect(lenormandDeck.summarize(items)[0]).toContain(
      `九宮格的核心是「${items[4].card.nameZh}」`,
    );
  });

  it("US-13 AC1: card ids map to Traditional Chinese names", () => {
    expect(cardName("tarot", "world")).toBe("世界");
    expect(cardName("tarot", "five-of-cups")).toBe("聖杯五");
    expect(cardName("lenormand", "rider")).toBe("騎士");
  });

  it("US-14 AC6: ids shared by both decks use the reading's own deck", () => {
    expect(cardName("lenormand", "tower")).toBe("塔");
    expect(cardName("tarot", "tower")).toBe("高塔");
    expect(cardName("lenormand", "moon")).toBe("月亮");
    expect(cardName("lenormand", "sun")).toBe("太陽");
  });
});
