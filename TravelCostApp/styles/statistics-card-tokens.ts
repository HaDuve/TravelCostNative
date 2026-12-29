import type { LayoutProfile } from "../util/layout";
import { constantScale } from "../util/scalingUtil";

/**
 * Tablet spacing for the Statistics cards. Their phone sizes grow with the
 * screen width, so a one-line card became 140pt tall on a 13" iPad.
 * Undefined on phones, which keep their own sizes.
 */
export function statisticsCardTokens(layout: LayoutProfile) {
  if (layout.breakpoint === "narrow") return undefined;

  const cardSpacing = {
    marginHorizontal: layout.space(3),
    marginBottom: layout.space(2),
  };
  const height = Math.max(48, Math.round(constantScale(44, 0.5)));

  return {
    /** One line: period and sum. */
    periodCard: { ...cardSpacing, height },
    periodCardOffset: height + cardSpacing.marginBottom,
    periodCardContent: { paddingHorizontal: layout.space(3), marginHorizontal: 0 },
    /** Title and progress bar. */
    categoryCard: { ...cardSpacing, paddingBottom: layout.space(2) },
    barChart: {
      minHeight: 0,
      marginTop: 0,
      paddingTop: layout.space(3),
      paddingBottom: layout.space(1),
      marginBottom: layout.space(3),
    },
  };
}
