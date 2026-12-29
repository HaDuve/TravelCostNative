import { i18n } from "../i18n/i18n";
import { useLayoutProfile } from "../store/layout-context";

/** Text for a period without expenses. Desktop has no Add button below the list. */
export function useEmptyPeriodText() {
  const { isDesktop } = useLayoutProfile();
  return i18n.t(isDesktop ? "noExpensesInPeriod" : "fallbackTextExpenses");
}
