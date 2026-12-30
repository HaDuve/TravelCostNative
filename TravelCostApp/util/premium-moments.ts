import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import Purchases, { type CustomerInfo } from "react-native-purchases";

import { ENTITLEMENT_ID } from "../components/Premium/PremiumConstants";
import { getMMKVObject, setMMKVObject } from "../store/mmkv";
import { MMKV_KEYS } from "../store/mmkv-keys";
import type { ExpenseData } from "./expense";
import safeLogError from "./error";

/** What someone said on the first day that they want to keep track of. */
export const GOALS = ["everyday", "abroad", "friends"] as const;
export type Goal = (typeof GOALS)[number];

/** What this device remembers about the way to Premium. */
type PremiumMoments = {
  goal?: Goal;
  isGoalAsked?: boolean;
  /** The question on closing the Premium page comes once. */
  isCloseAsked?: boolean;
  /** A new exchange rate was fetched by hand, one of the steps of the trial. */
  hasNewRate?: boolean;
  /** "tripid/uid" of the Trips that know this User has Premium. */
  premiumTrips?: string[];
};

export function premiumMoments(): PremiumMoments {
  return getMMKVObject(MMKV_KEYS.PREMIUM_MOMENTS) ?? {};
}

export function savePremiumMoments(change: PremiumMoments) {
  setMMKVObject(MMKV_KEYS.PREMIUM_MOMENTS, { ...premiumMoments(), ...change });
}

/** With fewer Expenses, the numbers say little. */
const MIN_EXPENSES_TO_COUNT = 10;
const MAX_NUMBERS = 3;

export type OwnNumber = {
  key: "expenses" | "days" | "countries" | "currencies";
  value: number;
};

/** What someone has tracked in the open Trip, empty while that is little. */
export function ownNumbers(expenses: ExpenseData[]): OwnNumber[] {
  if (expenses.length < MIN_EXPENSES_TO_COUNT) return [];
  const distinct = (values: (string | undefined)[]) =>
    new Set(values.filter(Boolean)).size;
  const numbers: OwnNumber[] = [
    { key: "expenses", value: expenses.length },
    {
      key: "days",
      value: distinct(
        expenses.map(({ date }) => new Date(date as never).toDateString()),
      ),
    },
    {
      key: "countries",
      value: distinct(expenses.map(({ country }) => country)),
    },
    {
      key: "currencies",
      value: distinct(expenses.map(({ currency }) => currency)),
    },
  ];
  // One country or one currency is nothing to show.
  return numbers.filter(({ value }) => value > 1).slice(0, MAX_NUMBERS);
}

/** When Premium ended, null for members and for people who never had it. */
export function premiumEndedOn(info?: CustomerInfo | null): DateTime | null {
  const premium = info?.entitlements.all?.[ENTITLEMENT_ID];
  if (!premium || premium.isActive || !premium.expirationDate) return null;
  return DateTime.fromISO(premium.expirationDate);
}

/** "Day 2 of 7" of a running free trial, null for everyone else. */
export function trialDay(
  info?: CustomerInfo | null,
  now: DateTime = DateTime.now(),
): { day: number; total: number } | null {
  const premium = info?.entitlements.active[ENTITLEMENT_ID];
  if (premium?.periodType !== "TRIAL" || !premium.expirationDate) return null;
  const start = DateTime.fromISO(premium.latestPurchaseDate);
  const total = Math.round(
    DateTime.fromISO(premium.expirationDate).diff(start, "days").days,
  );
  const day = Math.floor(now.diff(start, "days").days) + 1;
  return { day: Math.min(Math.max(day, 1), total), total };
}

/** The subscription as the App Store knows it: undefined until it answers, null when it does not. */
export function useCustomerInfo(
  isWanted = true,
): CustomerInfo | null | undefined {
  const [info, setInfo] = useState<CustomerInfo | null | undefined>(undefined);
  useEffect(() => {
    if (!isWanted) return;
    let isCurrent = true;
    const load = async () => {
      let next: CustomerInfo | null = null;
      try {
        next = await Purchases.getCustomerInfo();
      } catch (error) {
        safeLogError(error);
      }
      if (isCurrent) setInfo(next);
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [isWanted]);
  return info;
}
