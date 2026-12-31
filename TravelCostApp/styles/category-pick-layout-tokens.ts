import type { LayoutProfile } from "../util/layout";
import {
  categoryPickColumnCount,
  categoryPickTileMinHeight,
} from "../util/category-pick";
import { ActionRowTokens } from "./action-row-tokens";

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
    /** Room for a label at font scale 1, inside tilePaddingHorizontal. */
    tileLabelWidth: (tileWidth - layout.space(1)) / Math.max(fontScale, 1),
  };
}

export type CategoryPickLayoutTokens = ReturnType<
  typeof categoryPickLayoutTokens
>;

/** Average glyph width of the system font, as a share of the font size. */
const GLYPH_WIDTH = 0.55;
const MIN_LABEL_FONT_SIZE = 11;
/** Below this size, only the label that needs it shrinks. */
const SHARED_LABEL_FLOOR = 13;

/** Shrinks a label until its longest word fits, so words never break apart. */
export function categoryTileFontSize(
  label: string,
  tokens: Pick<CategoryPickLayoutTokens, "labelFontSize" | "tileLabelWidth">
): number {
  const longestWord = Math.max(
    1,
    ...label.split(/\s+/).map((word) => word.length)
  );
  const fitting = Math.floor(tokens.tileLabelWidth / (longestWord * GLYPH_WIDTH));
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
