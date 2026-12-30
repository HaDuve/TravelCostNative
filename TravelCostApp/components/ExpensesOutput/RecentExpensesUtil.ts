import { getAllExpenses, unTouchTraveler } from "../../util/http";

import { ExpenseContextType } from "../../store/expenses-context";
import safeLogError from "../../util/error";
import { isAuthFailureError } from "../../util/auth-failure";
import { retryLedgerCheckSoon } from "../../util/ledger-check";
import Toast from "react-native-toast-message";
import { i18n } from "../../i18n/i18n";

export async function fetchAndSetExpenses(
  showRefIndicator: boolean,
  showAnyIndicator: boolean,
  setIsFetching: (isFetching: boolean) => void,
  setRefreshing: (isRefreshing: boolean) => void,
  expensesCtx: ExpenseContextType,
  tripid: string,
  uid: string
) {
  if (showRefIndicator && showAnyIndicator) setIsFetching(true);
  if (showAnyIndicator) setRefreshing(true);
  try {
    await unTouchTraveler(tripid, uid);

    // Use delta sync by default (true = useDelta)
    // Create sync loading callback
    const syncLoadingCallback = {
      onStart: () => {
        expensesCtx.setIsSyncing(true);
      },
      onComplete: () => {
        expensesCtx.setIsSyncing(false);
      },
    };

    let expenses = await getAllExpenses(tripid, uid, true, syncLoadingCallback);
    expenses = expenses.filter((expense) => !isNaN(Number(expense.calcAmount)));

    if (expenses && expenses?.length !== 0) {
      expensesCtx.mergeExpenses(expenses);

      // Note: The merged expenses will be automatically saved to storage
      // via the useEffect in expenses-context.tsx that watches expensesState changes
    }
  } catch (error) {
    retryLedgerCheckSoon(tripid);
    if (isAuthFailureError(error)) {
      // Already logged under [AUTH-FAILURE]. Tell the Traveller the list may
      // be out of date instead of failing silently.
      Toast.show({
        type: "error",
        text1: i18n.t("error"),
        text2: i18n.t("toastAuthSyncFailed"),
      });
    } else {
      safeLogError(error);
    }
    // Ensure sync state is reset on error
    expensesCtx.setIsSyncing(false);
  }
  if (showRefIndicator && showAnyIndicator) setIsFetching(false);
  if (showAnyIndicator) setRefreshing(false);
}

export function getDateRangeExpenses(startDate, endDate, expenses) {
  const rangeExpenses = expenses.filter((expense) => {
    return expense.date >= startDate && expense.date <= endDate;
  });
  return rangeExpenses;
}
