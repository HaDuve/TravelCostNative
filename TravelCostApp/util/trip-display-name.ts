import { i18n } from "../i18n/i18n";

/**
 * The name of a Trip for the header of a screen. The Trip that was set up for
 * a new Traveller has no name yet: it is "Your budget", as in the list of
 * budgets.
 */
export function tripHeaderName(trip: {
  tripName?: string | null;
  isImplicitDefault?: boolean;
}): string {
  if (trip.tripName) return trip.tripName;
  return trip.isImplicitDefault ? i18n.t("yourBudget") : "";
}
