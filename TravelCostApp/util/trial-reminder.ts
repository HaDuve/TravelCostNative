import * as Notifications from "expo-notifications";
import { DateTime } from "luxon";
import type { CustomerInfo } from "react-native-purchases";

import { ENTITLEMENT_ID } from "../components/Premium/PremiumConstants";
import { i18n } from "../i18n/i18n";
import { _toDayMonthString } from "./dateTime";
import safeLogError from "./error";

const REMINDER_ID = "premium-trial-ends";
export const REMIND_DAYS_BEFORE = 2;
/** A shorter trial is over before a reminder helps. */
const MIN_TRIAL_DAYS = 4;

/** Day of the trial on which the reminder comes, null when there is none. */
export function reminderDay(trialDays: number): number | null {
  return trialDays >= MIN_TRIAL_DAYS ? trialDays - REMIND_DAYS_BEFORE : null;
}

/** End of a running free trial, null for everyone else. */
export function trialEnd(customerInfo: CustomerInfo): DateTime | null {
  const premium = customerInfo.entitlements.active[ENTITLEMENT_ID];
  if (premium?.periodType !== "TRIAL" || !premium.expirationDate) return null;
  return DateTime.fromISO(premium.expirationDate);
}

function reminderTime(customerInfo: CustomerInfo): DateTime | null {
  const premium = customerInfo.entitlements.active[ENTITLEMENT_ID];
  // Cancelled already: nothing will be charged, nothing to warn about.
  if (!premium?.willRenew) return null;
  const time = trialEnd(customerInfo)?.minus({ days: REMIND_DAYS_BEFORE });
  return time && time > DateTime.now() ? time : null;
}

async function mayNotify(mayAsk: boolean): Promise<boolean> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === "granted") return true;
  if (!mayAsk || !canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).status === "granted";
}

/**
 * Keeps the "your free trial ends" notification in step with the subscription:
 * set during a trial that will renew, removed after cancelling or paying.
 * Returns the time of the reminder, null when none is coming.
 */
export async function syncTrialReminder(
  customerInfo: CustomerInfo,
  { mayAsk = false } = {}
): Promise<DateTime | null> {
  try {
    const time = reminderTime(customerInfo);
    if (!time || !(await mayNotify(mayAsk))) {
      await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
      return null;
    }
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: i18n.t("trialReminderTitle", {
          date: _toDayMonthString(trialEnd(customerInfo)),
        }),
        body: i18n.t("trialReminderBody"),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: time.toJSDate(),
      },
    });
    return time;
  } catch (error) {
    safeLogError(error);
    return null;
  }
}
