import { StyleSheet } from "react-native";

import { cardStyle, Colors, Elevation, Radius } from "../constants/theme";
import { actionRowCardShell } from "./action-row-tokens";

/**
 * Surfaces that carry a shadow. On iOS a shadow needs a solid background on
 * the same view, so both always come from one style here.
 */
export const shadowRegressionStyles = StyleSheet.create({
  /** The budget card that leads Expenses and Overview. */
  expensesSummaryContainer: {
    ...cardStyle,
    borderRadius: Radius.xl,
  },
  actionRowCard: actionRowCardShell,
  addExpenseFab: {
    backgroundColor: Colors.brand,
    ...Elevation.floating,
  },
  scrollToTopFab: {
    backgroundColor: Colors.surface,
    ...Elevation.raised,
  },
  toastSurface: {
    backgroundColor: Colors.surface,
    ...Elevation.raised,
  },
  toastProgressBarTrack: {
    backgroundColor: Colors.sunken,
  },
});
