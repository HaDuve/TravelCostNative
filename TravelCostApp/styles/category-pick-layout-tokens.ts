import type { LayoutProfile } from "../util/layout";
import {
  categoryPickColumnCount,
  categoryPickTileMinHeight,
} from "../util/category-pick";
import { ActionRowTokens } from "./action-row-tokens";

/** The border every tile draws on each side, picked or not. */
export const CATEGORY_TILE_BORDER = 2;

/** Layout tokens for CategoryPickScreen — spacing/type from #387 layout module. */
export function categoryPickLayoutTokens(
  layout: LayoutProfile,
  fontScale: number,
  screenWidth: number
) {
  const tileWidth =
    (screenWidth - layout.space(2) * 2) / categoryPickColumnCount(layout) -
    layout.space(1) * 2;
  return {
    editButtonPaddingHorizontal: layout.space(1),
    listPaddingHorizontal: layout.space(2),
    listPaddingBottom: layout.space(1),
    bottomBarPaddingHorizontal: layout.space(2),
    bottomBarPaddingTop: layout.space(1),
    bottomBarSafeAreaFloor: layout.space(2),
    tileMargin: layout.space(1),
    tilePaddingHorizontal: layout.space(1) / 2,
    tileLabelMarginTop: layout.space(1) / 2,
    tileMinHeight: categoryPickTileMinHeight(layout, fontScale),
    /** Shared interactive-surface radius (ActionRow), not a one-off 12. */
    tileBorderRadius: ActionRowTokens.borderRadius,
    editFontSize: layout.type(16),
    labelFontSize: layout.type(15),
    /** Room for a label at font scale 1, inside the border and the padding. */
    tileLabelWidth:
      (tileWidth - CATEGORY_TILE_BORDER * 2 - layout.space(1)) /
      Math.max(fontScale, 1),
  };
}

export type CategoryPickLayoutTokens = ReturnType<
  typeof categoryPickLayoutTokens
>;

/**
 * Advance widths of the system font as shares of the font size, by kind of
 * glyph. A little generous, so that a word said to fit does fit.
 */
const NARROW_GLYPHS = "iljI.,:;'\u2019!|";
const SLIM_GLYPHS = "ftr-()/";
const WIDE_GLYPHS = "mwMW@%&";
/** From here on a glyph fills its square: Chinese, Japanese, Korean, emoji. */
const FIRST_SQUARE_GLYPH = 0x2e80;

function glyphWidth(glyph: string): number {
  if (NARROW_GLYPHS.includes(glyph)) return 0.28;
  if (SLIM_GLYPHS.includes(glyph)) return 0.39;
  if (WIDE_GLYPHS.includes(glyph)) return 0.9;
  if (glyph >= "0" && glyph <= "9") return 0.63;
  if ((glyph.codePointAt(0) ?? 0) >= FIRST_SQUARE_GLYPH) return 1;
  if (glyph !== glyph.toLowerCase()) return 0.7;
  // Cyrillic and letters with accents run wider than plain Latin ones
  return glyph > "\u007f" ? 0.63 : 0.58;
}

/** How wide a word is at font size 1. */
const wordWidth = (word: string) =>
  Array.from(word).reduce((width, glyph) => width + glyphWidth(glyph), 0);

const MIN_LABEL_FONT_SIZE = 11;
/** Below this size, only the label that needs it shrinks. */
const SHARED_LABEL_FLOOR = 13;

/** Shrinks a label until its widest word fits, so words never break apart. */
export function categoryTileFontSize(
  label: string,
  tokens: Pick<CategoryPickLayoutTokens, "labelFontSize" | "tileLabelWidth">
): number {
  const widestWord = Math.max(0.5, ...label.split(/\s+/).map(wordWidth));
  const fitting = Math.floor(tokens.tileLabelWidth / widestWord);
  return Math.max(
    MIN_LABEL_FONT_SIZE,
    Math.min(tokens.labelFontSize, fitting)
  );
}

/**
 * One size for the labels of a grid, so that its tiles read as one set: the
 * size of the label that needs the most room. One very long name does not
 * make all of them small: below the floor it shrinks alone.
 */
export function categoryGridFontSize(
  labels: string[],
  tokens: Pick<CategoryPickLayoutTokens, "labelFontSize" | "tileLabelWidth">
): number {
  const needed = labels.map((label) => categoryTileFontSize(label, tokens));
  const floor = Math.min(SHARED_LABEL_FLOOR, tokens.labelFontSize);
  return Math.max(floor, Math.min(tokens.labelFontSize, ...needed));
}
