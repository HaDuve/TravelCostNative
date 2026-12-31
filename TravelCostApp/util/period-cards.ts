import { DateTime } from "luxon";

import { i18n } from "../i18n/i18n";
import {
  toDaySpanLabel,
  toNumericDayMonth,
  toShortMonth,
  toShortWeekday,
} from "./dateTime";
import {
  getDateMinusDays,
  getDatePlusDays,
  getPreviousMondayDate,
  toDayMonthString,
  toMonthString,
} from "./date";
import type { ExpenseData } from "./expense";

type SpecificPeriodExpenses = {
  getSpecificDayExpenses: (date: Date) => ExpenseData[];
  getSpecificWeekExpenses: (date: Date) => ExpenseData[];
  getSpecificMonthExpenses: (date: Date) => ExpenseData[];
  getSpecificYearExpenses: (date: Date) => ExpenseData[];
};

/** First day of the running day, week, month or year. "total" has none. */
export function currentPeriodStart(periodName: string): Date | null {
  const now = new Date();
  switch (periodName) {
    case "day":
      return getDateMinusDays(now, 0) as Date;
    case "week":
      return getPreviousMondayDate(now) as Date;
    case "month":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "year":
      return new Date(now.getFullYear(), 0, 1);
    default:
      return null;
  }
}

export function isSamePeriodStart(a?: Date | null, b?: Date | null): boolean {
  if (!a || !b) return !a && !b;
  return a.toDateString() === b.toDateString();
}

/** Name of one card in the Overview's period list. "total" lists years. */
export function periodCardLabel(periodName: string, start: Date): string {
  switch (periodName) {
    case "day":
      if (isSamePeriodStart(start, new Date())) return i18n.t("today");
      if (isSamePeriodStart(start, getDateMinusDays(new Date(), 1) as Date))
        return i18n.t("yesterday");
      return toDayMonthString(start);
    case "week": {
      const thisWeek = currentPeriodStart("week") as Date;
      if (isSamePeriodStart(start, thisWeek)) return i18n.t("thisWeek");
      if (isSamePeriodStart(start, getDateMinusDays(thisWeek, 7) as Date))
        return i18n.t("lastWeek");
      return toDaySpanLabel(
        DateTime.fromJSDate(start),
        DateTime.fromJSDate(getDatePlusDays(start, 6) as Date),
      );
    }
    case "month":
      return `${toMonthString(start)} ${start.getFullYear()}`;
    default:
      return String(start.getFullYear());
  }
}

/** The few characters under one bar of the Overview's chart. "total" shows years. */
export function periodAxisLabel(periodName: string, start: Date): string {
  const dateTime = DateTime.fromJSDate(start);
  switch (periodName) {
    case "day":
      return toShortWeekday(dateTime);
    case "week":
      return toNumericDayMonth(dateTime);
    case "month":
      return toShortMonth(dateTime);
    default:
      return String(start.getFullYear());
  }
}

/** Expenses of the period that starts on this day. "total" lists years. */
export function expensesOfPeriod(
  expensesCtx: SpecificPeriodExpenses,
  periodName: string,
  start: Date
): ExpenseData[] {
  // the week lookup changes the date it is given
  const date = new Date(start);
  switch (periodName) {
    case "day":
      return expensesCtx.getSpecificDayExpenses(date);
    case "week":
      return expensesCtx.getSpecificWeekExpenses(date);
    case "month":
      return expensesCtx.getSpecificMonthExpenses(date);
    default:
      return expensesCtx.getSpecificYearExpenses(date);
  }
}
