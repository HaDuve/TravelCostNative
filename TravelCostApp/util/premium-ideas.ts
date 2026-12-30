import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { DateTime } from "luxon";
import Purchases, { type CustomerInfo } from "react-native-purchases";

import { ENTITLEMENT_ID } from "../components/Premium/PremiumConstants";
import { getMMKVObject, setMMKVObject } from "../store/mmkv";
import { MMKV_KEYS } from "../store/mmkv-keys";
import type { ExpenseData } from "./expense";
import safeLogError from "./error";
import type { Plan } from "./paywall";

/**
 * PROOF OF CONCEPT. Seven ideas for the Premium funnel, all off.
 * Turn one on to see it. What is not picked gets deleted together with its
 * component; what is picked loses its flag and gets its texts in all languages.
 */
export const PREMIUM_IDEAS = {
  /** 1. Asks on the first day what someone tracks, and shows Premium for that. */
  firstDayGoal: false,
  /** 2. The Premium page shows what someone has already tracked. */
  ownNumbers: false,
  /** 3. The first own category is free. */
  freeCategory: false,
  /** 4. Closing the Premium page asks once why, and answers it. */
  closeQuestion: false,
  /** 5. Three things to try during the free trial. */
  trialSteps: false,
  /** 6. Offers the yearly plan to someone who pays monthly. */
  switchToYearly: false,
  /** 7. Greets someone whose Premium ended with what is still theirs. */
  welcomeBack: false,
};

export const GOALS = ["everyday", "abroad", "friends"] as const;
export type Goal = (typeof GOALS)[number];

/** English only until HANNES has picked. */
export const IDEA_TEXT = {
  goalQuestion: "What do you want to keep track of?",
  goals: {
    everyday: {
      answer: "My everyday spending",
      icon: "home-outline",
      title: "Every month under control",
      text: "One budget per month, and categories that fit your life.",
    },
    abroad: {
      answer: "A time abroad",
      icon: "airplane-outline",
      title: "Know what it costs, anywhere",
      text: "A budget for every place, with new exchange rates any time.",
    },
    friends: {
      answer: "Costs with friends",
      icon: "people-outline",
      title: "A budget for every group",
      text: "Share as many budgets as you have friends to split with.",
    },
  },
  ownNumbersTitle: "This is already yours",
  expenses: "expenses",
  days: "days",
  countries: "countries",
  currencies: "currencies",
  freeCategoryTitle: "Your first own category is free",
  freeCategoryHint: "Name it and pick an icon",
  closeQuestion: "What holds you back?",
  closeHint: "We ask this once, never again.",
  trialTitle: (day: number, total: number) =>
    `Free trial, day ${day} of ${total}`,
  trialText: "Three things worth trying before it ends:",
  trialCategory: "Make your own category",
  trialBudget: "Start a third budget",
  trialRate: "Get a new exchange rate",
  yearlyTitle: (percent: number) => `Pay ${percent}% less with yearly`,
  yearlyText: (yearly: string, monthly: string) =>
    `${yearly} a year instead of 12 times ${monthly}.`,
  yearlyButton: "Switch to yearly",
  yearlyDone: "Done. Apple has confirmed the change.",
  backTitle: "Welcome back",
  backText: (date: string) =>
    `Your Premium ended on ${date}. Everything you made is still here:`,
  backCategories: (count: number) =>
    count === 1 ? "1 own category" : `${count} own categories`,
  backBudgets: (count: number) => `${count} budgets`,
} as const;

type IdeasState = {
  goal?: Goal;
  isGoalAsked?: boolean;
  isFreeCategoryUsed?: boolean;
  isCloseAsked?: boolean;
  hasNewRate?: boolean;
};

export function ideasState(): IdeasState {
  return getMMKVObject(MMKV_KEYS.PREMIUM_IDEAS) ?? {};
}

export function saveIdeasState(change: IdeasState) {
  setMMKVObject(MMKV_KEYS.PREMIUM_IDEAS, { ...ideasState(), ...change });
}

export function isFreeCategoryLeft(): boolean {
  return PREMIUM_IDEAS.freeCategory && !ideasState().isFreeCategoryUsed;
}

export type OwnNumbers = {
  expenses: number;
  days: number;
  countries: number;
  currencies: number;
};

/** Fewer say little about what someone would lose. */
const MIN_EXPENSES_TO_SHOW = 10;

/** What someone has put into the open budget, null while that is little. */
export function ownNumbers(expenses: ExpenseData[]): OwnNumbers | null {
  if (expenses.length < MIN_EXPENSES_TO_SHOW) return null;
  const distinct = (values: (string | undefined)[]) =>
    new Set(values.filter(Boolean)).size;
  return {
    expenses: expenses.length,
    days: distinct(
      expenses.map(({ date }) => new Date(date as never).toDateString()),
    ),
    countries: distinct(expenses.map(({ country }) => country)),
    currencies: distinct(expenses.map(({ currency }) => currency)),
  };
}

/** When Premium ended, null for members and for people who never had it. */
export function premiumEndedOn(info: CustomerInfo | null): DateTime | null {
  const premium = info?.entitlements.all[ENTITLEMENT_ID];
  if (!premium || premium.isActive || !premium.expirationDate) return null;
  return DateTime.fromISO(premium.expirationDate);
}

/** "Day 2 of 7" of a running free trial, null for everyone else. */
export function trialDay(
  info: CustomerInfo | null,
  now = DateTime.now(),
): { day: number; total: number } | null {
  const premium = info?.entitlements.active[ENTITLEMENT_ID];
  if (premium?.periodType !== "TRIAL" || !premium.expirationDate) return null;
  const start = DateTime.fromISO(premium.latestPurchaseDate);
  const end = DateTime.fromISO(premium.expirationDate);
  const total = Math.round(end.diff(start, "days").days);
  const day = Math.floor(now.diff(start, "days").days) + 1;
  return { day: Math.min(Math.max(day, 1), total), total };
}

/** The yearly plan, for someone who pays monthly, will renew, and would save. */
export function yearlyForMonthlyMember(
  info: CustomerInfo | null,
  plans: Plan[],
): { yearly: Plan; monthly: Plan } | null {
  const premium = info?.entitlements.active[ENTITLEMENT_ID];
  const monthly = plans.find(({ kind }) => kind === "monthly");
  const yearly = plans.find(({ kind }) => kind === "yearly");
  if (!premium?.willRenew || premium.periodType === "TRIAL") return null;
  if (!monthly || !yearly?.savedPercent) return null;
  return premium.productIdentifier === monthly.id ? { yearly, monthly } : null;
}

/** The subscription as RevenueCat knows it, read again on every visit. */
export function useCustomerInfo(isWanted: boolean): CustomerInfo | null {
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!isWanted) return;
      let isCurrent = true;
      Purchases.getCustomerInfo()
        .then((next) => isCurrent && setInfo(next))
        .catch(safeLogError);
      return () => {
        isCurrent = false;
      };
    }, [isWanted]),
  );
  return info;
}
