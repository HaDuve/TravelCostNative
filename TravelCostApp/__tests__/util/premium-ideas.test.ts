import { DateTime } from "luxon";
import type { CustomerInfo } from "react-native-purchases";

import type { ExpenseData } from "../../util/expense";
import type { Plan } from "../../util/paywall";
import {
  isFreeCategoryLeft,
  ownNumbers,
  PREMIUM_IDEAS,
  premiumEndedOn,
  saveIdeasState,
  trialDay,
  yearlyForMonthlyMember,
} from "../../util/premium-ideas";

const info = (premium: object, isActive = true) =>
  ({
    entitlements: {
      active: isActive ? { Premium: premium } : {},
      all: { Premium: { isActive, ...premium } },
    },
  }) as unknown as CustomerInfo;

const plan = (kind: string, savedPercent: number | null = null) =>
  ({ kind, id: kind, savedPercent }) as Plan;

describe("Premium ideas", () => {
  it("are all off until picked", () => {
    expect(Object.values(PREMIUM_IDEAS)).toEqual(Array(7).fill(false));
  });

  it("counts what someone tracked, once it is worth showing", () => {
    const expense = (day: number, currency: string) =>
      ({
        date: `2026-12-0${day}T12:00:00`,
        currency,
        country: "Vietnam",
      }) as unknown as ExpenseData;
    const few = [expense(1, "VND"), expense(2, "EUR")];
    expect(ownNumbers(few)).toBeNull();
    expect(ownNumbers(Array(5).fill(few).flat())).toEqual({
      expenses: 10,
      days: 2,
      countries: 1,
      currencies: 2,
    });
  });

  it("knows the day of a trial", () => {
    const trial = info({
      periodType: "TRIAL",
      latestPurchaseDate: "2026-12-01T10:00:00Z",
      expirationDate: "2026-12-08T10:00:00Z",
    });
    const at = (iso: string) => trialDay(trial, DateTime.fromISO(iso));
    expect(at("2026-12-01T10:00:00Z")).toEqual({ day: 1, total: 7 });
    expect(at("2026-12-03T09:00:00Z")).toEqual({ day: 2, total: 7 });
    expect(at("2026-12-08T10:00:00Z")).toEqual({ day: 7, total: 7 });
    expect(trialDay(info({ periodType: "NORMAL" }))).toBeNull();
  });

  it("greets only someone whose Premium ended", () => {
    const expirationDate = "2026-11-12T10:00:00Z";
    expect(premiumEndedOn(info({ expirationDate }, false))?.toMillis()).toBe(
      Date.parse(expirationDate),
    );
    expect(premiumEndedOn(info({ expirationDate }))).toBeNull();
    expect(
      premiumEndedOn({ entitlements: { active: {}, all: {} } } as CustomerInfo),
    ).toBeNull();
  });

  it("offers yearly only to a paying monthly member who saves with it", () => {
    const plans = [plan("yearly", 37), plan("monthly")];
    const member = {
      productIdentifier: "monthly",
      willRenew: true,
      periodType: "NORMAL",
    };
    expect(yearlyForMonthlyMember(info(member), plans)?.yearly.kind).toBe(
      "yearly",
    );
    for (const change of [
      { productIdentifier: "yearly" },
      { willRenew: false },
      { periodType: "TRIAL" },
    ]) {
      expect(
        yearlyForMonthlyMember(info({ ...member, ...change }), plans),
      ).toBeNull();
    }
    expect(
      yearlyForMonthlyMember(info(member), [plan("yearly"), plan("monthly")]),
    ).toBeNull();
  });

  it("gives one own category away, once", () => {
    PREMIUM_IDEAS.freeCategory = true;
    expect(isFreeCategoryLeft()).toBe(true);
    saveIdeasState({ isFreeCategoryUsed: true });
    expect(isFreeCategoryLeft()).toBe(false);
    PREMIUM_IDEAS.freeCategory = false;
  });
});
