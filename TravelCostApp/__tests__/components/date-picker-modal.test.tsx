import * as React from "react";
import { fireEvent, screen, within } from "@testing-library/react-native";
import * as Localization from "expo-localization";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-US" }]),
  getCalendars: jest.fn(() => [{ firstWeekday: 2 }]),
}));

import DatePickerModal from "../../components/UI/DatePickerModal";
import { CALENDAR_MAX_FONT_SCALE } from "../../components/UI/DayRangeCalendar";
import { i18n } from "../../i18n/i18n";
import { renderWithAppProviders } from "../fixtures/app-providers";

/** New Year's Eve 2026, a Thursday. */
const TODAY = new Date(2026, 11, 31, 14, 30);

const day = (date: number, month = 12, year = 2026) =>
  new Date(year, month - 1, date);

type Held = { startDate?: Date | string; endDate?: Date | string };

function renderPicker(held: Held = {}) {
  const onCancelRange = jest.fn();
  const onConfirmRange = jest.fn();
  const element = (visible: boolean, days: Held) => (
    <DatePickerModal
      showDatePickerRange={visible}
      onCancelRange={onCancelRange}
      onConfirmRange={onConfirmRange}
      {...days}
    />
  );
  const view = renderWithAppProviders(element(true, held));
  return {
    onCancelRange,
    onConfirmRange,
    show: (visible: boolean, days: Held = held) =>
      view.rerender(element(visible, days)),
  };
}

const tap = (date: number, month = 12, year = 2026) =>
  fireEvent.press(screen.getByTestId(`calendar-day-${year}-${month}-${date}`));

const isPicked = (date: number, month = 12, year = 2026) =>
  screen.getByTestId(`calendar-day-${year}-${month}-${date}`).props
    .accessibilityState.selected;

const pickedLine = () =>
  screen.getByTestId("date-picker-picked").props.children;

const done = () => fireEvent.press(screen.getByTestId("date-picker-done"));

describe("DatePickerModal", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(TODAY);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens on today, in the month of today", () => {
    renderPicker();

    expect(screen.getByText("December 2026")).toBeTruthy();
    expect(isPicked(31)).toBe(true);
    expect(isPicked(30)).toBe(false);
    expect(pickedLine()).toContain("2026");
  });

  it("hands over today as the first and the last day when nothing else is tapped", () => {
    const { onConfirmRange } = renderPicker();

    done();

    expect(onConfirmRange).toHaveBeenCalledTimes(1);
    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(31),
      endDate: day(31),
    });
  });

  it("picks one day with one tap on a day before today", () => {
    const { onConfirmRange } = renderPicker();

    tap(24);
    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(24),
      endDate: day(24),
    });
  });

  it("picks one day with one tap on a day after today as well", () => {
    const { onConfirmRange } = renderPicker();

    fireEvent.press(screen.getByTestId("calendar-next"));
    tap(2, 1, 2027);

    expect(isPicked(2, 1, 2027)).toBe(true);
    expect(isPicked(1, 1, 2027)).toBe(false);

    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(2, 1, 2027),
      endDate: day(2, 1, 2027),
    });
  });

  it("opens on the day the field holds, in its month", () => {
    renderPicker({
      startDate: new Date(2026, 9, 12, 19, 40).toISOString(),
      endDate: new Date(2026, 9, 12, 19, 40).toISOString(),
    });

    expect(screen.getByText("October 2026")).toBeTruthy();
    expect(isPicked(12, 10)).toBe(true);
    expect(isPicked(13, 10)).toBe(false);
  });

  it("opens on the days in a row the field holds, and replaces them with the first tap", () => {
    const { onConfirmRange } = renderPicker({
      startDate: day(20, 10),
      endDate: day(24, 10),
    });

    expect([19, 20, 22, 24, 25].map((date) => isPicked(date, 10))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);

    tap(28, 10);
    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(28, 10),
      endDate: day(28, 10),
    });
  });

  it("opens on what the field holds now, not on what it held before", () => {
    const { show } = renderPicker({ startDate: day(5, 12), endDate: day(5) });

    show(false);
    show(true, { startDate: day(3, 8), endDate: day(3, 8) });

    expect(screen.getByText("August 2026")).toBeTruthy();
    expect(isPicked(3, 8)).toBe(true);
  });

  it("picks several days in a row with a tap on the first and one on the last", () => {
    const { onConfirmRange } = renderPicker();

    tap(20);
    tap(24);

    expect([19, 20, 22, 24, 25].map((date) => isPicked(date))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(pickedLine()).toContain(" – ");

    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(20),
      endDate: day(24),
    });
  });

  it("starts over with the next tap once the last day is set", () => {
    const { onConfirmRange } = renderPicker();

    tap(20);
    tap(24);
    tap(22);
    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(22),
      endDate: day(22),
    });
  });

  it("forgets days that were tapped when it is left with the X", () => {
    const { onCancelRange, onConfirmRange, show } = renderPicker();

    tap(10);
    fireEvent.press(screen.getByTestId("date-picker-close"));
    expect(onCancelRange).toHaveBeenCalledTimes(1);
    expect(onConfirmRange).not.toHaveBeenCalled();

    show(false);
    show(true);

    expect(isPicked(10)).toBe(false);
    expect(isPicked(31)).toBe(true);
  });

  it("is left by a tap beside the card as well", () => {
    const { onCancelRange } = renderPicker();

    fireEvent.press(screen.getByTestId("date-picker-backdrop"));

    expect(onCancelRange).toHaveBeenCalledTimes(1);
  });

  it("opens again on the day that was picked last when the field tells none", () => {
    const { onConfirmRange, show } = renderPicker();

    tap(5, 12);
    done();
    show(false);
    show(true);

    expect(isPicked(5)).toBe(true);
    expect(isPicked(31)).toBe(false);

    // the first tap picks a day alone here too
    tap(9);
    done();

    expect(onConfirmRange).toHaveBeenLastCalledWith({
      startDate: day(9),
      endDate: day(9),
    });
  });

  it("steps through the months and opens again on the month of the picked day", () => {
    const { show } = renderPicker();

    fireEvent.press(screen.getByTestId("calendar-previous"));
    expect(screen.getByText("November 2026")).toBeTruthy();
    fireEvent.press(screen.getByTestId("calendar-next"));
    fireEvent.press(screen.getByTestId("calendar-next"));
    expect(screen.getByText("January 2027")).toBeTruthy();

    show(false);
    show(true);

    expect(screen.getByText("December 2026")).toBeTruthy();
  });

  it("keeps the room of six weeks in every month, so the arrows stay where they are", () => {
    renderPicker();
    const weeksOfRoom = () =>
      screen.queryAllByTestId("calendar-week-room").length;

    // December 2026 touches five weeks from Monday on
    expect(weeksOfRoom()).toBe(1);

    // February 2027 starts on a Monday and fills four weeks
    fireEvent.press(screen.getByTestId("calendar-next"));
    fireEvent.press(screen.getByTestId("calendar-next"));
    expect(screen.getByText("February 2027")).toBeTruthy();
    expect(weeksOfRoom()).toBe(2);

    // May 2027 starts on a Saturday and touches six
    fireEvent.press(screen.getByTestId("calendar-next"));
    fireEvent.press(screen.getByTestId("calendar-next"));
    fireEvent.press(screen.getByTestId("calendar-next"));
    expect(screen.getByText("May 2027")).toBeTruthy();
    expect(weeksOfRoom()).toBe(0);
  });

  it("shows the months of the year in the room the days took", () => {
    renderPicker();

    fireEvent(screen.getByTestId("calendar-days"), "layout", {
      nativeEvent: { layout: { height: 292 } },
    });
    fireEvent.press(screen.getByTestId("calendar-title"));

    expect(screen.getByTestId("calendar-months")).toHaveStyle({ height: 292 });
  });

  it("jumps to a month far away through the title", () => {
    const { onConfirmRange } = renderPicker();

    fireEvent.press(screen.getByTestId("calendar-title"));
    // the arrows step through the years now
    fireEvent.press(screen.getByTestId("calendar-previous"));
    fireEvent.press(screen.getByTestId("calendar-previous"));
    fireEvent.press(screen.getByTestId("calendar-month-3"));

    expect(screen.getByText("March 2024")).toBeTruthy();

    tap(15, 3, 2024);
    done();

    expect(onConfirmRange).toHaveBeenCalledWith({
      startDate: day(15, 3, 2024),
      endDate: day(15, 3, 2024),
    });
  });

  it("starts the week on Monday where the device does", () => {
    renderPicker();

    const weekdays = screen
      .getAllByTestId("calendar-weekday", { includeHiddenElements: true })
      .map((label) => label.props.children);

    expect(weekdays).toHaveLength(7);
    expect(weekdays[0]).toBe("Mon");
    expect(weekdays[6]).toBe("Sun");
  });

  it("starts the week on Sunday where the device does", () => {
    jest
      .mocked(Localization.getCalendars)
      .mockReturnValue([{ firstWeekday: 1 }] as never);

    renderPicker();

    const weekdays = screen
      .getAllByTestId("calendar-weekday", { includeHiddenElements: true })
      .map((label) => label.props.children);
    expect(weekdays[0]).toBe("Sun");
    expect(weekdays[6]).toBe("Sat");

    jest
      .mocked(Localization.getCalendars)
      .mockReturnValue([{ firstWeekday: 2 }] as never);
  });

  it("lets its words grow with the text size only as far as a column is wide", () => {
    renderWithAppProviders(
      <DatePickerModal
        showDatePickerRange
        onCancelRange={jest.fn()}
        onConfirmRange={jest.fn()}
      />,
    );

    const weekdays = screen.getAllByTestId("calendar-weekday", {
      includeHiddenElements: true,
    });

    expect(weekdays).toHaveLength(7);
    // at an accessibility size "Mon" and "Wed" were cut to "M…" and "W…"
    weekdays.forEach((weekday) =>
      expect(weekday.props.maxFontSizeMultiplier).toBe(CALENDAR_MAX_FONT_SCALE),
    );
    // the picked days stay on their one line, and the day numbers do not grow
    const picked = screen.getByTestId("date-picker-picked");
    expect(picked.props.maxFontSizeMultiplier).toBe(CALENDAR_MAX_FONT_SCALE);
    expect(picked.props.adjustsFontSizeToFit).toBe(true);
    expect(CALENDAR_MAX_FONT_SCALE).toBeLessThanOrEqual(1.3);
  });

  it("says how several days are picked, and is titled with what the days are for", () => {
    renderWithAppProviders(
      <DatePickerModal
        showDatePickerRange
        onCancelRange={jest.fn()}
        onConfirmRange={jest.fn()}
        title="Start and end dates"
      />,
    );

    expect(screen.getByText("Start and end dates")).toBeTruthy();
    expect(screen.getByText(i18n.t("datePickerPeriodHint"))).toBeTruthy();
    expect(
      within(screen.getByTestId("date-picker-done")).getByText(i18n.t("done")),
    ).toBeTruthy();
  });

  it("names every day in full for VoiceOver", () => {
    renderPicker();

    expect(
      screen.getByTestId("calendar-day-2026-12-24").props.accessibilityLabel,
    ).toMatch(/Thursday/);
  });
});
