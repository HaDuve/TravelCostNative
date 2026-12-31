import { scaled } from "../constants/theme";
import type { LayoutProfile } from "../util/layout";

/**
 * Layout of the header that leads Expenses and Overview: date line, budget
 * name and the period switch. The same on both tabs, so switching tabs does
 * not move anything.
 */
export function tripPeriodLayoutTokens(layout: LayoutProfile) {
  const gutter = layout.space(3);
  // a phone on its side has no height to spare
  const isCompact = layout.orientation === "landscape" && !layout.isLargeScreen;

  return {
    isCompact,
    gutter,
    titleFontSize: scaled(isCompact ? 22 : 28),
    container: {
      paddingHorizontal: gutter,
      paddingTop: isCompact ? layout.space(1) : layout.space(2),
      paddingBottom: isCompact ? layout.space(1) : layout.space(2),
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
