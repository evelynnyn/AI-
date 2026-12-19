import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  findCard,
  lenormandDeck,
  tarotDeck,
  type LenormandCard,
  type TarotCard,
} from "@/lib/tarot/decks";

import { CardFace } from "./card-face";

const card = (id: string) => findCard("tarot", id) as TarotCard;

describe("CardFace", () => {
  it("US-16 AC1 / US-18 AC1: major, minor and Lenormand cards share one drawn face, no images", () => {
    const faces = [
      { c: card("star"), f: tarotDeck.getFaceInfo(card("star")) },
      {
        c: card("five-of-cups"),
        f: tarotDeck.getFaceInfo(card("five-of-cups")),
      },
      {
        c: findCard("lenormand", "rider") as LenormandCard,
        f: lenormandDeck.getFaceInfo(
          findCard("lenormand", "rider") as LenormandCard,
        ),
      },
    ];
    const { container } = render(
      <>
        {faces.map(({ c, f }) => (
          <CardFace key={c.id} card={c} face={f} />
        ))}
      </>,
    );

    expect(container.querySelectorAll("img")).toHaveLength(0);
    const rendered = screen.getAllByTestId("card-face");
    expect(rendered).toHaveLength(3);
    // Same layers on every card: background, inner window, frame, Chinese name.
    const layers = rendered.map((el) =>
      [...el.firstElementChild!.firstElementChild!.children].map(
        (n) => n.tagName,
      ),
    );
    expect(new Set(layers.map((l) => l.join())).size).toBe(1);
    expect(within(rendered[0]).getByText("星星")).toBeInTheDocument();
    expect(within(rendered[2]).getByText("騎士")).toBeInTheDocument();
  });

  it("US-20 AC1: a card shows its corner label, Chinese and English names", () => {
    const ace = card("ace-of-cups");
    render(<CardFace card={ace} face={tarotDeck.getFaceInfo(ace)} />);

    const face = screen.getByTestId("card-face");
    expect(within(face).queryByRole("img")).toBeNull();
    expect(within(face).getByText("聖杯王牌")).toBeInTheDocument();
    expect(within(face).getByText("Ace of Cups")).toBeInTheDocument();
  });

  it("US-05 AC2: a reversed card turns the whole face 180 degrees", () => {
    const fool = card("fool");
    render(
      <CardFace card={fool} face={tarotDeck.getFaceInfo(fool)} reversed />,
    );

    const inner = screen.getByTestId("card-face").firstElementChild;
    expect(inner).toHaveClass("rotate-180");
  });

  it("US-20 AC2: a Lenormand card shows its number and playing-card symbol", () => {
    const rider = findCard("lenormand", "rider") as LenormandCard;
    render(<CardFace card={rider} face={lenormandDeck.getFaceInfo(rider)} />);

    const face = screen.getByTestId("card-face");
    expect(within(face).queryByRole("img")).toBeNull();
    expect(within(face).getByText(rider.nameZh)).toBeInTheDocument();
    expect(face.textContent).toContain(String(rider.number));
    const suit = /[♥♦♠♣]/.exec(rider.playingCard)![0];
    expect(face.textContent).toContain(suit);
  });

  it("US-20 AC3: a reversed text card turns around like an illustrated one", () => {
    const ace = card("ace-of-cups");
    render(<CardFace card={ace} face={tarotDeck.getFaceInfo(ace)} reversed />);

    const face = screen.getByTestId("card-face");
    expect(face.firstElementChild).toHaveClass("rotate-180");
    expect(within(face).getByText("聖杯王牌")).toBeInTheDocument();
  });

  it("US-17 AC2: number cards show their suit icon and corner number", () => {
    const paths = (id: string) => {
      const c = card(id);
      const { container, unmount } = render(
        <CardFace card={c} face={tarotDeck.getFaceInfo(c)} />,
      );
      const face = within(screen.getByTestId("card-face"));
      expect(face.getByText("5")).toBeInTheDocument();
      const d = [...container.querySelectorAll("svg path")].map((p) =>
        p.getAttribute("d"),
      );
      unmount();
      return d;
    };

    const cups = paths("five-of-cups");
    const swords = paths("five-of-swords");
    expect(cups.length).toBeGreaterThan(0);
    expect(cups).not.toEqual(swords);
  });
});
