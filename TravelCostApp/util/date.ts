import { DateTime } from "luxon";
import {
  _toMonthString,
  _getDateMinusDays,
  _daysBetween,
  _getDatePlusDays,
  _getFormattedDate,
  _isToday,
  _toShortFormat,
  _toShortSpan,
  _toDayMonthString,
  _getPreviousMondayDate,
} from "./dateTime";
import safeLogError from "./error";

// for every function, if typeof date is DateTime, return _functionName(date,...args)
// this will call the equivalent function in dateTime.ts

export type DateOrDateTime = Date | DateTime;

export function getFormattedDate(date: DateOrDateTime) {
  if (!date || date?.toString()?.length < 1) return "";
  if (date instanceof DateTime) {
    return _getFormattedDate(date);
  }
  if (date instanceof Date) {
    return _getFormattedDate(DateTime.fromJSDate(date));
  }
}

export const isToday = (someDate: DateOrDateTime) => {
  if (someDate instanceof DateTime) {
    return _isToday(someDate);
  }
  const today = new Date();
  return (
    someDate.getDate() == today.getDate() &&
    someDate.getMonth() == today.getMonth() &&
    someDate.getFullYear() == today.getFullYear()
  );
};

export function toShortFormat(date: DateOrDateTime) {
  if (date instanceof DateTime) {
    return _toShortFormat(date);
  }
  return _toShortFormat(DateTime.fromJSDate(date));
}

/** A span of days with the year said once when both days are in it. */
export function toShortSpan(start: DateOrDateTime, end: DateOrDateTime) {
  const asDateTime = (date: DateOrDateTime) =>
    date instanceof DateTime ? date : DateTime.fromJSDate(date);
  return _toShortSpan(asDateTime(start), asDateTime(end));
}

export function toDayMonthString(date: DateOrDateTime) {
  if (date instanceof DateTime) {
    return _toDayMonthString(date);
  } else {
    return _toDayMonthString(DateTime.fromJSDate(date));
  }
  // const monthNames = [
  //   "January",
  //   "February",
  //   "March",
  //   "April",
  //   "May",
  //   "June",
  //   "July",
  //   "August",
  //   "September",
  //   "October",
  //   "November",
  //   "December",
  // ];

  // const day = date.getDate();

  // const monthIndex = date.getMonth();
  // const monthName = monthNames[monthIndex];

  // // const year = date.getFullYear();

  // return `${day} ${monthName}`;
}

export function toMonthString(date: DateOrDateTime) {
  if (date instanceof DateTime) return _toMonthString(date);
  else {
    return _toMonthString(DateTime.fromJSDate(date));
  }
  // const monthNames = [
  //   "January",
  //   "February",
  //   "March",
  //   "April",
  //   "May",
  //   "June",
  //   "July",
  //   "August",
  //   "September",
  //   "October",
  //   "November",
  //   "December",
  // ];

  // const monthIndex = date.getMonth();
  // const monthName = monthNames[monthIndex];
  // return monthName;
}

export function getEarliestDate(dateISOs: string[]) {
  if (!dateISOs || dateISOs.length === 0) return null;
  // in case any date is not a string turn it into a iso
  dateISOs.forEach((dateISO) => {
    if (!isIsoDate(dateISO)) {
      try {
        dateISO = new Date(dateISO).toISOString();
      } catch (e) {
        safeLogError(e);
      }
    }
  });
  return dateISOs.reduce(function (pre, cur) {
    return Date.parse(pre) > Date.parse(cur) ? cur : pre;
  });
}

export function getLatestDate(dateISOs: string[]) {
  if (!dateISOs || dateISOs.length === 0) return null;
  return dateISOs.reduce(function (pre, cur) {
    return Date.parse(pre) < Date.parse(cur) ? cur : pre;
  });
}

export function isIsoDate(str: string) {
  if (!str || typeof str !== "string") return false;
  if (str.includes("T")) {
    // this is datetime
    if (!/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(str)) return false;
  } else {
    // this is date only
    if (!/\d{4}-\d{2}-\d{2}/.test(str)) return false;
  }
  const d = new Date(str);
  return (
    d instanceof Date && !isNaN(d.getTime()) && d.toISOString().startsWith(str)
  ); // valid date
}

export function getDateMinusDays(date: DateOrDateTime, days: number) {
  if (date instanceof DateTime) return _getDateMinusDays(date, days);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);
}

/**
 * Calculates the absolute number of days between two dates.
 * @param date_1 The first date.
 * @param date_2 The second date.
 * @returns The non-negative number of days between the two dates.
 */
export function daysBetween(date_1: DateOrDateTime, date_2: DateOrDateTime) {
  if (date_1 instanceof DateTime && date_2 instanceof DateTime)
    return _daysBetween(date_1, date_2);
  if (date_1 instanceof DateTime) date_1 = date_1.toJSDate();
  if (date_2 instanceof DateTime) date_2 = date_2.toJSDate();
  const difference = date_1.getTime() - date_2.getTime();
  const days = Math.ceil(difference / (1000 * 3600 * 24));
  if (days < 0) return days * -1;
  return days;
}

export function getDatePlusDays(date: DateOrDateTime, days) {
  if (date instanceof DateTime) return _getDatePlusDays(date, days);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function getPreviousMondayDate(date: DateOrDateTime) {
  if (date instanceof DateTime) return _getPreviousMondayDate(date);
  let prevMonday = date;
  prevMonday = new Date(
    prevMonday.setDate(prevMonday.getDate() - ((prevMonday.getDay() + 6) % 7))
  );
  // sets the date object to last Monday, if the current day is Monday,
  // set it to the current date

  prevMonday = new Date(prevMonday.setHours(0, 0, 0)); // sets hours, mins, secs to 0
  return prevMonday;
}

export const getLocaleDateFormat = (separator = "-") => {
  // A fake date and with each part different to be able to identify later
  const fakeDate = new Date();
  fakeDate.setDate(22);
  fakeDate.setMonth(10); // index
  fakeDate.setFullYear(1999);

  const format = new Intl.DateTimeFormat(navigator.language)
    .format(fakeDate)
    .replace(fakeDate.getDate().toString(), "DD")
    // also consider the month as an index
    .replace((fakeDate.getMonth() + 1).toString(), "MM")
    .replace(fakeDate.getFullYear().toString(), "YYYY");

  return format.replace(/\W/g, separator);
};

/** Parse ISO date string for expense forms; falls back to now when empty/invalid. */
export function createSafeDate(dateValue: string): Date {
  if (dateValue && dateValue !== "") {
    const parsedDate = DateTime.fromISO(dateValue);
    return parsedDate.isValid
      ? parsedDate.toJSDate()
      : DateTime.now().toJSDate();
  }
  return DateTime.now().toJSDate();
}
