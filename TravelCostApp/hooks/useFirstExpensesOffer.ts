import { useCallback, useContext } from "react";
import { useFocusEffect } from "@react-navigation/native";

import { NetworkContext } from "../store/network-context";
import { UserContext } from "../store/user-context";
import {
  isFirstExpensesOfferDue,
  markFirstExpensesOfferShown,
} from "../util/first-expenses-offer";
import { openPaywall } from "../util/paywall";

/** Lets someone see the new Expense in the list first. */
const OFFER_DELAY_MS = 1500;

/**
 * Introduces Premium once, on the list, after the first few Expenses: the
 * moment someone knows what the app does for them.
 */
export function useFirstExpensesOffer(
  navigation: { navigate: (screen: string, params?: object) => void },
  expenseCount: number
) {
  const { isPremium, checkPremium } = useContext(UserContext);
  const { isConnected } = useContext(NetworkContext);

  useFocusEffect(
    useCallback(() => {
      if (isPremium || !isConnected || !isFirstExpensesOfferDue()) return;
      let isCurrent = true;
      const timer = setTimeout(async () => {
        if (await checkPremium?.()) return;
        if (!isCurrent || !isFirstExpensesOfferDue()) return;
        markFirstExpensesOfferShown();
        openPaywall(navigation, "first_expenses");
      }, OFFER_DELAY_MS);
      return () => {
        isCurrent = false;
        clearTimeout(timer);
      };
      // The count changes when the new Expense arrives in the list.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPremium, isConnected, expenseCount])
  );
}
