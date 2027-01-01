import {
  SCROLL_TO_TOP_AT_REST,
  SCROLL_TO_TOP_MIN_OFFSET,
  SCROLL_TO_TOP_TURN,
  scrollToTopAfter,
} from "../../util/scroll-to-top";

/** Whether the button is shown after the list passed these offsets in turn. */
const shownAfter = (...offsets: number[]) =>
  offsets.reduce(scrollToTopAfter, SCROLL_TO_TOP_AT_REST).shown;

const FAR = SCROLL_TO_TOP_MIN_OFFSET + 1000;

describe("the button that leads back to the top of a list", () => {
  it("stays away while the list is read downwards", () => {
    expect(shownAfter(100, 400, 900, FAR)).toBe(false);
  });

  it("comes when a list that is far from its top is moved up", () => {
    expect(shownAfter(FAR, FAR - SCROLL_TO_TOP_TURN - 1)).toBe(true);
  });

  it("takes a move up that is no longer than a slip of the finger for none", () => {
    expect(shownAfter(FAR, FAR - SCROLL_TO_TOP_TURN)).toBe(false);
  });

  it("adds up a move up that arrives in small steps", () => {
    expect(shownAfter(FAR, FAR - 12, FAR - 24, FAR - 36)).toBe(true);
  });

  it("stays while the list keeps moving up or rests", () => {
    expect(shownAfter(FAR, FAR - 100, FAR - 300, FAR - 300)).toBe(true);
  });

  it("leaves when the list is moved down again", () => {
    expect(shownAfter(FAR, FAR - 100, FAR - 100 + SCROLL_TO_TOP_TURN + 1)).toBe(
      false,
    );
  });

  it("stays through a move down that is no longer than a slip of the finger", () => {
    expect(shownAfter(FAR, FAR - 100, FAR - 100 + SCROLL_TO_TOP_TURN)).toBe(
      true,
    );
  });

  it("measures a move down from the highest point the list reached", () => {
    expect(shownAfter(FAR, FAR - 100, FAR - 200, FAR - 190)).toBe(true);
    expect(shownAfter(FAR, FAR - 100, FAR - 200, FAR - 160)).toBe(false);
  });

  it("leaves when the list is back near its top", () => {
    expect(shownAfter(FAR, FAR - 100, SCROLL_TO_TOP_MIN_OFFSET)).toBe(false);
    expect(shownAfter(FAR, FAR - 100, 0)).toBe(false);
  });

  it("is not offered near the top, whichever way the list moves", () => {
    expect(shownAfter(SCROLL_TO_TOP_MIN_OFFSET, 100)).toBe(false);
  });

  it("comes back with the next move up", () => {
    expect(shownAfter(FAR, FAR - 100, FAR + 200, FAR + 100)).toBe(true);
  });

  it("comes when the end of the list springs back", () => {
    const END = FAR;
    expect(shownAfter(END, END + 80, END)).toBe(true);
  });
});
