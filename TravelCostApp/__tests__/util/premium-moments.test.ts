import { DateTime } from "luxon";
import type { CustomerInfo } from "react-native-purchases";

import {
  ownNumbers,
  premiumEndedOn,
  trialDay,
} from "../../util/premium-moments";
import { makeExpense } from "../fixtures/expense";

const info = (premium: object, isActive = true) =>
  ({
    entitlements: {
      active: isActive ? { Premium: premium } : {},
      all: { Premium: { isActive, ...premium } },
    },
  }) as unknown as CustomerInfo;

describe("what someone has tracked", () => {
  const expense = (i: number, currency = "VND") =>
    makeExpense({
      id: `e${i}`,
      date: DateTime.fromISO(`2026-12-0${(i % 2) + 1}T12:00:00`),
      country: "Vietnam",
      currency,
    });

  it("is not worth showing with a few Expenses", () => {
    expect(ownNumbers([1, 2, 3].map((i) => expense(i)))).toEqual([]);
  });

  it("leaves out a single country or currency", () => {
    const ten = Array.from({ length: 10 }, (_, i) => expense(i));
    expect(ownNumbers(ten)).toEqual([
      { key: "expenses", value: 10 },
      { key: "days", value: 2 },
    ]);
    expect(ownNumbers([...ten, expense(11, "EUR")])[2]).toEqual({
      key: "currencies",
      value: 2,
    });
  });
});

describe("trialDay", () => {
  const trial = info({
    periodType: "TRIAL",
    latestPurchaseDate: "2026-12-01T10:00:00Z",
    expirationDate: "2026-12-08T10:00:00Z",
  });

  it.each([
    ["2026-12-01T10:00:00Z", 1],
    ["2026-12-03T09:00:00Z", 2],
    ["2026-12-08T10:00:00Z", 7],
  ])("at %s is day %d of 7", (now, day) => {
    expect(trialDay(trial, DateTime.fromISO(now))).toEqual({ day, total: 7 });
  });

  it("is null without a running trial", () => {
    expect(trialDay(info({ periodType: "NORMAL" }))).toBeNull();
    expect(trialDay(null)).toBeNull();
  });
});

describe("premiumEndedOn", () => {
  it("is the end for someone who had Premium, and null for everyone else", () => {
    const expirationDate = "2026-11-12T10:00:00Z";
    expect(premiumEndedOn(info({ expirationDate }, false))?.toMillis()).toBe(
      Date.parse(expirationDate)
    );
    expect(premiumEndedOn(info({ expirationDate }))).toBeNull();
    expect(premiumEndedOn(undefined)).toBeNull();
  });
});
