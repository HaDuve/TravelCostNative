import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import DatePickerContainer from "../../components/UI/DatePickerContainer";
import { i18n } from "../../i18n/i18n";
import { toShortFormat, toShortSpan } from "../../util/date";

const day = (iso: string) => new Date(`${iso}T12:00:00`);

function renderRow(startDate: string, endDate: string, onOpen = jest.fn()) {
  render(
    <DatePickerContainer
      testID="date-row"
      variant="row"
      openDatePickerRange={onOpen}
      startDate={day(startDate).toISOString()}
      endDate={day(endDate).toISOString()}
      dateIsRanged={startDate !== endDate}
    />,
  );
  return onOpen;
}

describe("the Date row of a form", () => {
  it("shows one day as that day and opens the calendar", () => {
    const onOpen = renderRow("2027-01-03", "2027-01-03");

    expect(screen.getByText(toShortFormat(day("2027-01-03")))).toBeTruthy();

    fireEvent.press(screen.getByTestId("date-row"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("says the year of a span once, and reads the span to VoiceOver", () => {
    renderRow("2027-01-03", "2027-01-12");

    const span = toShortSpan(day("2027-01-03"), day("2027-01-12"));
    expect(span.match(/2027/g)).toHaveLength(1);
    expect(screen.getByText(span)).toBeTruthy();
    expect(screen.getByTestId("date-row").props.accessibilityLabel).toBe(
      `${i18n.t("dateLabel")}, ${span}`,
    );
  });

  it("makes a span over New Year smaller before it cuts it", () => {
    renderRow("2026-12-30", "2027-01-12");

    // "30. Dez. 2026 – 12. Jan. 2027" ended in "20…" in the German app.
    const value = screen.getByText(
      toShortSpan(day("2026-12-30"), day("2027-01-12")),
    );
    expect(value.props.numberOfLines).toBe(1);
    expect(value.props.adjustsFontSizeToFit).toBe(true);
    expect(value.props.minimumFontScale).toBeLessThan(1);
  });
});
