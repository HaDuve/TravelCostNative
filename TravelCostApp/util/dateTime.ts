import { DateTime } from "luxon";
import { i18n } from "../i18n/i18n";
import { DateOrDateTime } from "./date";
/* *
getFormattedDate
isToday
toShortFormat
toDayMonthString
toDayMonthString2
toMonthString
getDateMinusDays
daysBetween
getDatePlusDays
getPreviousMondayDate
*/
export function _getFormattedDate(dateTime: DateTime): string {
  return dateTime.toISO();
}
export function _isToday(dateTime: DateTime): boolean {
  return dateTime.hasSame(DateTime.now(), "day");
}
/**
 * The iOS bundle only declares English, so the system locale of a German phone is
 * "en_DE": German order with English month names. Use the app language instead.
 * English keeps the system locale, so the day/month order still follows the region.
 */
function inAppLanguage(dateTime: DateTime): DateTime {
  return i18n.locale.startsWith("en")
    ? dateTime
    : dateTime.setLocale(i18n.locale);
}
/**
 * The same rule for dates that are written with Intl: the app language, and
 * for English the locale of the system, which is left out.
 */
export function dateLocale(): string | undefined {
  return i18n.locale.startsWith("en") ? undefined : i18n.locale;
}
/** "Jan 5, 2027" or "5. Jan. 2027": the day as it is written, no "05". */
export function _toShortFormat(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({
    // weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
/**
 * A span of days: "Jan 3 – Jan 12, 2027". The year is said once when both
 * days are in it, so that the span fits the row of a form; a span over New
 * Year says both: "Dec 30, 2026 – Jan 12, 2027".
 */
export function _toShortSpan(start: DateTime, end: DateTime): string {
  const first =
    start.year === end.year
      ? inAppLanguage(start).toLocaleString({ month: "short", day: "numeric" })
      : _toShortFormat(start);
  return `${first} – ${_toShortFormat(end)}`;
}
/** "Thu", in the app language. */
export function toShortWeekday(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({ weekday: "short" });
}
/** "Dec", in the app language. */
export function toShortMonth(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({ month: "short" });
}
/** "12/21" or "21.12.": day and month in numbers, in the order of the region. */
export function toNumericDayMonth(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({
    day: "numeric",
    month: "numeric",
  });
}
/** "Dec 7 – Dec 13" or "7. Dez. – 13. Dez.": a span of days, in the app language. */
export function toDaySpanLabel(start: DateTime, end: DateTime): string {
  const dayMonth = (dateTime: DateTime) =>
    inAppLanguage(dateTime).toLocaleString({ day: "numeric", month: "short" });
  return `${dayMonth(start)} – ${dayMonth(end)}`;
}
/** "Thursday, Dec 31", in the app language. */
export function toWeekdayDateLabel(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}
/** "Dec 28, 2026, 2:05 PM", in the app language and the phone's time zone. */
export function toDateTimeLabel(iso: string): string {
  return inAppLanguage(DateTime.fromISO(iso)).toLocaleString(
    DateTime.DATETIME_MED
  );
}
export function _toDayMonthString(dateTime: DateTime): string {
  // return localized day and month string
  return inAppLanguage(dateTime).toLocaleString({
    // weekday: "short",
    month: "long",
    day: "numeric",
  });
}
// export function _toDayMonthString2(dateTime: DateTime): string {
//   return dateTime.toFormat("dd MMMM");
// }
export function _toMonthString(dateTime: DateTime): string {
  return inAppLanguage(dateTime).toLocaleString({
    // weekday: "short",
    month: "long",
  });
}
export function _getDateMinusDays(dateTime: DateTime, days: number): DateTime {
  return dateTime.minus({ days });
}
export function _daysBetween(dateTime1: DateTime, dateTime2: DateTime): number {
  const days = dateTime1.diff(dateTime2, "days").days;
  if (days < 0) return days * -1;
  return days;
}
export function _getDatePlusDays(dateTime: DateTime, days: number): DateTime {
  return dateTime.plus({ days });
}
export function _getPreviousMondayDate(dateTime: DateTime): DateTime {
  return dateTime.startOf("week");
}

export function isSameDay(dateTime1: any, dateTime2: any): boolean {
  if (!dateTime1 || !dateTime2) return false;
  if (typeof dateTime1 === "string") dateTime1 = DateTime.fromISO(dateTime1);
  if (typeof dateTime2 === "string") dateTime2 = DateTime.fromISO(dateTime2);
  if (typeof dateTime1 === "number") dateTime1 = DateTime.fromMillis(dateTime1);
  if (typeof dateTime2 === "number") dateTime2 = DateTime.fromMillis(dateTime2);
  if (typeof dateTime1 === typeof Date)
    dateTime1 = DateTime.fromJSDate(dateTime1);
  if (typeof dateTime2 === typeof Date)
    dateTime2 = DateTime.fromJSDate(dateTime2);
  return (
    dateTime1?.toString().slice(0, 10) === dateTime2?.toString().slice(0, 10)
  );
}
