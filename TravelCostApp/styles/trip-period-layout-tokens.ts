import { scaled } from "../constants/theme";
import type { LayoutProfile } from "../util/layout";

/**
 * What scrolls away under the header of a tab fades into the ground over
 * this height, below the header. The header ends this much earlier, and what
 * scrolls below it starts with this much free room: so nothing is faded
 * while a list rests at its top, and nothing moved.
 */
export const PINNED_HEADER_FADE_HEIGHT = 8;

/**
 * Layout of the header that leads Expenses and Overview: date line, budget
 * name and the period switch. The same on both tabs, so switching tabs does
 * not move anything.
 */
export function tripPeriodLayoutTokens(layout: LayoutProfile) {
  const gutter = layout.space(3);
  // a phone on its side has no height to spare
  const isCompact = layout.orientation === "landscape" && !layout.isLargeScreen;
  const gapBelow = isCompact ? layout.space(1) : layout.space(2);

  return {
    isCompact,
    gutter,
    titleFontSize: scaled(isCompact ? 22 : 28),
    container: {
      paddingHorizontal: gutter,
      paddingTop: isCompact ? layout.space(1) : layout.space(2),
      // the rest of the gap is the free room that leads what scrolls
      paddingBottom: Math.max(0, gapBelow - PINNED_HEADER_FADE_HEIGHT),
    },
    /** The line with the date, the connection and the sync mark. */
    periodDateHeader: {
      minHeight: scaled(18),
      marginBottom: 2,
    },
    titleRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: layout.space(2),
      minHeight: 44,
    },
    /** The period switch. */
    periodHeaderRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      marginTop: isCompact ? 0 : layout.space(2),
      maxWidth: layout.controlMaxWidth,
      width: "100%" as const,
    },
  };
}

export type TripPeriodLayoutTokens = ReturnType<typeof tripPeriodLayoutTokens>;

/**
 * Where the period switch starts below the top of the header, while the
 * lines above it have their least height. What stands beside the header
 * lines up with the switch by this, until the header has been measured.
 */
export function periodRowOffset(tokens: TripPeriodLayoutTokens) {
  return (
    tokens.container.paddingTop +
    tokens.periodDateHeader.minHeight +
    tokens.periodDateHeader.marginBottom +
    tokens.titleRow.minHeight +
    tokens.periodHeaderRow.marginTop
  );
}
