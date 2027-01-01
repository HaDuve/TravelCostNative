import * as Localization from "expo-localization";

/** A weekday as JavaScript counts it: 0 is Sunday, 6 is Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type CalendarDay = {
  /** Midnight of that day, in the time of the device. */
  date: Date;
  /** The number that is shown: 1 to 31. */
  day: number;
  /** False for the days of the months before and after that fill the weeks. */
  inMonth: boolean;
};

/**
 * One or several days in a row. Without `end`, the last day is still open:
 * the next tap on a later day sets it.
 */
export type DayRange = { start: Date; end?: Date };

const MONDAY: Weekday = 1;

/**
 * The weekday a week starts with on this device: Monday in most of the
 * world, Sunday in the United States, or what was chosen in the Settings.
 */
export function deviceFirstWeekday(): Weekday {
  // expo-localization counts from Sunday = 1
  const first = Localization.getCalendars?.()?.[0]?.firstWeekday;
  if (typeof first !== "number" || first < 1 || first > 7) return MONDAY;
  return (first - 1) as Weekday;
}

/** Midnight of the day a moment is in, in the time of the device. */
export function startOfDay(moment: Date): Date {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
}

/**
 * The day a field holds, as a Date or as text. Null when it holds none, or
 * something that is no date.
 */
export function dayOf(held: Date | string | null | undefined): Date | null {
  if (!held) return null;
  if (held instanceof Date) {
    return Number.isNaN(held.getTime()) ? null : startOfDay(held);
  }
  // "2026-12-31" alone is that day here, not midnight in Greenwich
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(held.trim());
  if (dateOnly) {
    return new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    );
  }
  const moment = new Date(held);
  return Number.isNaN(moment.getTime()) ? null : startOfDay(moment);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * The weeks of a month, each from the first weekday on. The first and the
 * last week are filled up with the days of the neighboring months.
 *
 * `month` counts from 0, as a JavaScript Date does.
 */
export function monthWeeks(
  year: number,
  month: number,
  firstWeekday: Weekday,
): CalendarDay[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() - firstWeekday + 7) % 7;
  const cells = Math.ceil((lead + daysInMonth) / 7) * 7;

  const weeks: CalendarDay[][] = [];
  for (let cell = 0; cell < cells; cell += 1) {
    // Date rolls a day before the 1st or after the last over to its month
    const date = new Date(year, month, cell - lead + 1);
    if (cell % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push({
      date,
      day: date.getDate(),
      inMonth: date.getMonth() === first.getMonth(),
    });
  }
  return weeks;
}

/** The seven weekdays in the order of a week that starts with `firstWeekday`. */
export function weekdayOrder(firstWeekday: Weekday): Weekday[] {
  return Array.from(
    { length: 7 },
    (_, position) => ((firstWeekday + position) % 7) as Weekday,
  );
}

/**
 * What a tap on a day makes of the days picked so far. A day after an open
 * start closes the period; any other tap starts anew with that day. The same
 * day twice is a period of one day.
 *
 * The days a picker opens with are closed, so that the first tap picks that
 * day alone: see `closed`.
 */
export function pickDay(range: DayRange, day: Date): DayRange {
  if (range.end || day.getTime() < range.start.getTime()) {
    return { start: day };
  }
  return { start: range.start, end: day };
}

/** The same days with nothing left open: the next tap starts anew. */
export function closed(range: DayRange): Required<DayRange> {
  const end =
    range.end && range.end.getTime() > range.start.getTime()
      ? range.end
      : range.start;
  return { start: range.start, end };
}

/** Where a day stands in the picked days. */
export type DayPlace = "none" | "only" | "start" | "between" | "end";

export function placeInRange(range: DayRange, day: Date): DayPlace {
  const time = day.getTime();
  const start = range.start.getTime();
  const end = range.end?.getTime();
  if (end == null || end === start) return time === start ? "only" : "none";
  if (time === start) return "start";
  if (time === end) return "end";
  return time > start && time < end ? "between" : "none";
}
