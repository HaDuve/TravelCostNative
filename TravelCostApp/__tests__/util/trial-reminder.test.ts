import type { CustomerInfo } from "react-native-purchases";

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  ENTITLEMENT_ID: "Premium",
}));

import * as Notifications from "expo-notifications";
import { reminderDay, syncTrialReminder } from "../../util/trial-reminder";

const customer = (premium: Record<string, unknown> = {}) =>
  ({
    entitlements: {
      active: {
        Premium: {
          periodType: "TRIAL",
          willRenew: true,
          expirationDate: "2026-01-08T09:00:00.000Z",
          ...premium,
        },
      },
    },
  }) as unknown as CustomerInfo;

const permission = (status: string, canAskAgain = true) =>
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({ status, canAskAgain } as never);

describe("Reminder before the free trial ends", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T09:00:00.000Z"));
    permission("granted");
  });
  afterEach(() => jest.useRealTimers());

  it("comes two days before the first payment", async () => {
    const time = await syncTrialReminder(customer());

    expect(time?.toUTC().toISO()).toBe("2026-01-06T09:00:00.000Z");
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: { type: "date", date: new Date("2026-01-06T09:00:00.000Z") },
      })
    );
    expect(reminderDay(7)).toBe(5);
    expect(reminderDay(3)).toBeNull();
  });

  it("is removed once the trial is cancelled, paid or over", async () => {
    for (const premium of [
      { willRenew: false },
      { periodType: "NORMAL" },
      { expirationDate: "2026-01-02T09:00:00.000Z" },
      { expirationDate: null },
    ]) {
      expect(await syncTrialReminder(customer(premium))).toBeNull();
    }
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(
      Notifications.cancelScheduledNotificationAsync
    ).toHaveBeenCalledTimes(4);
  });

  it("asks for permission only right after the purchase", async () => {
    permission("undetermined");
    jest
      .mocked(Notifications.requestPermissionsAsync)
      .mockResolvedValue({ status: "granted" } as never);

    expect(await syncTrialReminder(customer())).toBeNull();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

    expect(await syncTrialReminder(customer(), { mayAsk: true })).toBeTruthy();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("promises no reminder after a No", async () => {
    permission("denied", false);
    expect(await syncTrialReminder(customer(), { mayAsk: true })).toBeNull();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
