import {
  CATEGORY_TILE_BORDER,
  categoryGridFontSize,
  categoryPickLayoutTokens,
  categoryTileFontSize,
} from "../../styles/category-pick-layout-tokens";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import { layoutFor } from "../../util/layout";
import { categoryPickTileMinHeight } from "../../util/category-pick";

describe("categoryPickLayoutTokens", () => {
  const layout = layoutFor({ width: 390, height: 844 });

  it("uses layout space/type tokens for padding, gaps, and type sizes", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);

    expect(tokens.tileMargin).toBe(layout.space(1));
    expect(tokens.listPaddingHorizontal).toBe(layout.space(2));
    expect(tokens.bottomBarPaddingTop).toBe(layout.space(1));
    expect(tokens.labelFontSize).toBe(layout.type(15));
    expect(tokens.editFontSize).toBe(layout.type(16));
  });

  it("reuses ActionRow border radius instead of a hardcoded 12", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);
    expect(tokens.tileBorderRadius).toBe(ActionRowTokens.borderRadius);
    expect(tokens.tileBorderRadius).not.toBe(12);
  });

  it("grows tile minHeight with fontScale", () => {
    const normal = categoryPickLayoutTokens(layout, 1, 390);
    const large = categoryPickLayoutTokens(layout, 2, 390);
    expect(normal.tileMinHeight).toBe(categoryPickTileMinHeight(layout, 1));
    expect(large.tileMinHeight).toBe(categoryPickTileMinHeight(layout, 2));
    expect(large.tileMinHeight).toBeGreaterThan(normal.tileMinHeight);
  });

  it("shrinks a label only when its longest word would break", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);

    expect(categoryTileFontSize("Food", tokens)).toBe(tokens.labelFontSize);
    expect(categoryTileFontSize("Visa runs and fees", tokens)).toBe(
      tokens.labelFontSize
    );
    const long = categoryTileFontSize("Accommodation", tokens);
    expect(long).toBeLessThan(tokens.labelFontSize);
    expect(long).toBeGreaterThanOrEqual(11);
  });

  it("gives a word with wide letters less than a word as long with narrow ones", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);

    // 13 letters each: two m here, i and t there
    expect(categoryTileFontSize("Accommodation", tokens)).toBeLessThan(
      categoryTileFontSize("Subscriptions", tokens)
    );
  });

  it("counts the room for a label inside the border of the tile", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);
    const tileWidth = (390 - layout.space(2) * 2) / 3 - layout.space(1) * 2;

    expect(tokens.tileLabelWidth).toBe(
      tileWidth - CATEGORY_TILE_BORDER * 2 - tokens.tilePaddingHorizontal * 2
    );
  });

  it("takes a glyph that fills its square as a whole one", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);

    // ten of them are wider than ten Latin letters
    expect(categoryTileFontSize("\u65c5\u884c".repeat(5), tokens)).toBeLessThan(
      categoryTileFontSize("abcdefghno", tokens)
    );
  });

  describe("the one label size of a grid", () => {
    const tokens = categoryPickLayoutTokens(layout, 1, 390);

    it("is the full size while every label fits", () => {
      expect(categoryGridFontSize(["Food", "Transport"], tokens)).toBe(
        tokens.labelFontSize
      );
    });

    it("is the size of the label that needs the most room", () => {
      const needed = categoryTileFontSize("Subscriptions", tokens);
      expect(needed).toBeLessThan(tokens.labelFontSize);
      expect(needed).toBeGreaterThan(13);

      expect(
        categoryGridFontSize(["Food", "Subscriptions", "Transport"], tokens)
      ).toBe(needed);
    });

    it("does not follow one very long name below a readable size", () => {
      const veryLong = "Krankenversicherungsbeitrag";
      expect(categoryTileFontSize(veryLong, tokens)).toBeLessThan(13);

      expect(categoryGridFontSize(["Food", veryLong], tokens)).toBe(13);
    });

    it("is the full size for a grid without labels", () => {
      expect(categoryGridFontSize([], tokens)).toBe(tokens.labelFontSize);
    });
  });
});
