import * as Localization from "expo-localization";

import {
  closed,
  dayOf,
  deviceFirstWeekday,
  isSameDay,
  monthWeeks,
  pickDay,
  placeInRange,
  startOfDay,
  weekdayOrder,
} from "../../util/calendar-month";

jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-US" }]),
  getCalendars: jest.fn(() => [{ firstWeekday: 2 }]),
}));

const SUNDAY = 0;
const MONDAY = 1;

const day = (year: number, month: number, date: number) =>
  new Date(year, month - 1, date);

/** The numbers of a month as a calendar prints them, "." for other months. */
const printed = (year: number, month: number, firstWeekday: 0 | 1) =>
  monthWeeks(year, month - 1, firstWeekday).map((week) =>
    week.map((cell) => (cell.inMonth ? String(cell.day) : ".")).join(" "),
  );

describe("the weeks of a month", () => {
  it("start on Monday where the week does", () => {
    // 1 December 2026 is a Tuesday
    expect(printed(2026, 12, MONDAY)).toEqual([
      ". 1 2 3 4 5 6",
      "7 8 9 10 11 12 13",
      "14 15 16 17 18 19 20",
      "21 22 23 24 25 26 27",
      "28 29 30 31 . . .",
    ]);
  });

  it("start on Sunday where the week does", () => {
    expect(printed(2026, 12, SUNDAY)).toEqual([
      ". . 1 2 3 4 5",
      "6 7 8 9 10 11 12",
      "13 14 15 16 17 18 19",
      "20 21 22 23 24 25 26",
      "27 28 29 30 31 . .",
    ]);
  });

  it("need four rows for a February that fits, and six for a long month that starts late", () => {
    // February 2027 starts on a Monday and has 28 days
    expect(printed(2027, 2, MONDAY)).toHaveLength(4);
    // August 2026 starts on a Saturday and has 31 days
    expect(printed(2026, 8, MONDAY)).toHaveLength(6);
  });

  it("are filled up with the days of the neighboring months", () => {
    const weeks = monthWeeks(2026, 11, MONDAY);
    const firstCell = weeks[0][0];
    const lastCell = weeks[weeks.length - 1][6];

    expect(isSameDay(firstCell.date, day(2026, 11, 30))).toBe(true);
    expect(firstCell.inMonth).toBe(false);
    expect(isSameDay(lastCell.date, day(2027, 1, 3))).toBe(true);
    expect(lastCell.inMonth).toBe(false);
  });

  it("hold every day at midnight, so a day is the same moment wherever it is read", () => {
    monthWeeks(2026, 11, MONDAY)
      .flat()
      .forEach((cell) => {
        expect(cell.date.getTime()).toBe(startOfDay(cell.date).getTime());
      });
  });
});

describe("the first day of the week", () => {
  const calendars = jest.mocked(Localization.getCalendars);

  it.each([
    [1, 0, "Sunday"],
    [2, 1, "Monday"],
    [7, 6, "Saturday"],
  ])("is what the device says: %i is %s", (reported, expected) => {
    calendars.mockReturnValueOnce([{ firstWeekday: reported }] as never);
    expect(deviceFirstWeekday()).toBe(expected);
  });

  it("is Monday where the device does not say", () => {
    calendars.mockReturnValueOnce([{ firstWeekday: null }] as never);
    expect(deviceFirstWeekday()).toBe(1);
    calendars.mockReturnValueOnce([] as never);
    expect(deviceFirstWeekday()).toBe(1);
  });

  it("leads the names of the weekdays", () => {
    expect(weekdayOrder(MONDAY)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdayOrder(SUNDAY)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("picking days", () => {
  const today = day(2026, 12, 31);

  it("closes a period with a later day", () => {
    expect(pickDay({ start: day(2026, 12, 20) }, day(2026, 12, 24))).toEqual({
      start: day(2026, 12, 20),
      end: day(2026, 12, 24),
    });
  });

  it("starts anew with an earlier day", () => {
    expect(pickDay({ start: today }, day(2026, 12, 20))).toEqual({
      start: day(2026, 12, 20),
    });
  });

  it("starts anew once a period is closed, whichever day is tapped", () => {
    const period = { start: day(2026, 12, 20), end: day(2026, 12, 24) };

    expect(pickDay(period, day(2026, 12, 22))).toEqual({
      start: day(2026, 12, 22),
    });
    expect(pickDay(period, day(2026, 12, 28))).toEqual({
      start: day(2026, 12, 28),
    });
  });

  it("makes a period of one day of the same day twice", () => {
    expect(pickDay({ start: today }, today)).toEqual({
      start: today,
      end: today,
    });
  });
});

describe("the days a picker opens with", () => {
  const today = day(2026, 12, 31);

  it("leave nothing open, so that the first tap picks that day alone", () => {
    expect(pickDay(closed({ start: today }), day(2027, 1, 2))).toEqual({
      start: day(2027, 1, 2),
    });
    expect(
      pickDay(
        closed({ start: day(2026, 12, 20), end: day(2026, 12, 24) }),
        day(2026, 12, 28),
      ),
    ).toEqual({ start: day(2026, 12, 28) });
  });

  it("are one day when the last day is missing or lies before the first", () => {
    expect(closed({ start: today })).toEqual({ start: today, end: today });
    expect(closed({ start: today, end: day(2026, 12, 1) })).toEqual({
      start: today,
      end: today,
    });
  });

  it("keep a period as it is", () => {
    const period = { start: day(2026, 12, 20), end: day(2026, 12, 24) };

    expect(closed(period)).toEqual(period);
  });
});

describe("the day a field holds", () => {
  it("is the day of a Date, without its time", () => {
    expect(dayOf(new Date(2026, 11, 31, 23, 59))).toEqual(day(2026, 12, 31));
  });

  it("is read from a moment written with its time", () => {
    const moment = new Date(2026, 11, 24, 18, 5);

    expect(dayOf(moment.toISOString())).toEqual(day(2026, 12, 24));
  });

  it("is that day here when only the day is written", () => {
    expect(dayOf("2026-03-01")).toEqual(day(2026, 3, 1));
  });

  it("is none for an empty field or for what is no date", () => {
    expect(dayOf("")).toBeNull();
    expect(dayOf(null)).toBeNull();
    expect(dayOf(undefined)).toBeNull();
    expect(dayOf("soon")).toBeNull();
    expect(dayOf(new Date("soon"))).toBeNull();
  });
});

describe("where a day stands in the picked days", () => {
  const period = { start: day(2026, 12, 20), end: day(2026, 12, 24) };

  it("marks the ends and what lies between them", () => {
    expect(placeInRange(period, day(2026, 12, 19))).toBe("none");
    expect(placeInRange(period, day(2026, 12, 20))).toBe("start");
    expect(placeInRange(period, day(2026, 12, 22))).toBe("between");
    expect(placeInRange(period, day(2026, 12, 24))).toBe("end");
    expect(placeInRange(period, day(2026, 12, 25))).toBe("none");
  });

  it("marks one day alone while the period is open or one day long", () => {
    expect(placeInRange({ start: period.start }, period.start)).toBe("only");
    expect(placeInRange({ start: period.start }, period.end)).toBe("none");
    expect(
      placeInRange({ start: period.start, end: period.start }, period.start),
    ).toBe("only");
  });
});
