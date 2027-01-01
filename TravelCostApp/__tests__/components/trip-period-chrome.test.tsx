import * as React from "react";
import { Dimensions, processColor, StyleSheet, Text } from "react-native";
import { fireEvent, within } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import TripPeriodChrome, {
  type TripPeriodChromeProps,
} from "../../components/layout/TripPeriodChrome";
import { Colors, withAlpha } from "../../constants/theme";
import LayoutContextProvider from "../../store/layout-context";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { layoutFor } from "../../util/layout";

const periodItems = [
  { label: "Today", value: "day" },
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
  { label: "Year", value: "year" },
  { label: "Total", value: "total" },
];

function flattenStyle(screen: { getByTestId: (id: string) => any }, testID: string) {
  return StyleSheet.flatten(
    screen.getByTestId(testID).props.style
  ) as Record<string, unknown>;
}

function renderTripPeriodChrome(
  width: number,
  height: number,
  props: Partial<TripPeriodChromeProps> = {}
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <TripPeriodChrome
        tripLabel="Japan 2026"
        metaLabel="Thursday, Dec 31"
        periodValue="month"
        periodItems={periodItems}
        onPeriodValueChange={jest.fn()}
        {...props}
      />
    </LayoutContextProvider>,
    { wrapNavigation: false }
  );
}

describe("TripPeriodChrome", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("leads with the date line, the budget name as the title and one segment per period", () => {
    const screen = renderTripPeriodChrome(390, 844);

    expect(
      within(screen.getByTestId("period-date-header")).getByText(
        "Thursday, Dec 31"
      )
    ).toBeTruthy();
    const title = screen.getByTestId("period-trip-title");
    expect(title).toHaveTextContent("Japan 2026");
    expect(title.props.accessibilityRole).toBe("header");
    for (const { value, label } of periodItems) {
      expect(
        within(screen.getByTestId(`period-switch-${value}`)).getByText(label)
      ).toBeTruthy();
    }
  });

  it("marks the period that is shown and tells the screen when another one is picked", () => {
    const onPeriodValueChange = jest.fn();
    const screen = renderTripPeriodChrome(390, 844, { onPeriodValueChange });

    expect(
      screen.getByTestId("period-switch-month").props.accessibilityState
    ).toEqual({ selected: true });
    expect(
      screen.getByTestId("period-switch-week").props.accessibilityState
    ).toEqual({ selected: false });

    fireEvent.press(screen.getByTestId("period-switch-week"));
    expect(onPeriodValueChange).toHaveBeenCalledWith("week");

    // the period that is shown already does nothing
    fireEvent.press(screen.getByTestId("period-switch-month"));
    expect(onPeriodValueChange).toHaveBeenCalledTimes(1);
  });

  it("puts the switch on its own row below the title on a phone", () => {
    const screen = renderTripPeriodChrome(390, 844);

    expect(
      within(screen.getByTestId("period-header-row")).getByTestId(
        "period-switch"
      )
    ).toBeTruthy();
  });

  it("puts the switch beside the title on a phone that lies on its side", () => {
    const screen = renderTripPeriodChrome(844, 390);

    expect(screen.queryByTestId("period-header-row")).toBeNull();
    expect(screen.getByTestId("period-switch")).toBeTruthy();
  });

  it("shows that the phone is offline next to the date, and the action of the screen", () => {
    const screen = renderTripPeriodChrome(390, 844, {
      statusLabel: "Offline",
      statusTone: "warning",
      headerAction: <Text testID="header-action">select</Text>,
    });

    const status = screen.getByTestId("period-status");
    expect(within(status).getByText("Offline")).toBeTruthy();
    expect(within(status).getByTestId("icon-cloud-offline-outline")).toBeTruthy();
    expect(screen.getByTestId("header-action")).toBeTruthy();
  });

  it("lets what scrolls away under it fade into the ground instead of ending at an edge", () => {
    const screen = renderTripPeriodChrome(390, 844);
    const fade = screen.getByTestId("period-header-fade");
    const style = flattenStyle(screen, "period-header-fade");

    // from the ground of the screen to nothing
    expect(fade.props.colors).toEqual([
      processColor(Colors.canvas),
      processColor(withAlpha(Colors.canvas, 0)),
    ]);
    // below the header, by its own height in points
    expect(style.position).toBe("absolute");
    expect(style.height).toBe(PINNED_HEADER_FADE_HEIGHT);
    expect(style.bottom).toBe(-PINNED_HEADER_FADE_HEIGHT);
    // never in the way of a tap on the list
    expect(fade.props.pointerEvents).toBe("none");
  });

  it("tells where its period switch starts, for what lines up with it beside the header", () => {
    const onPeriodRowLayout = jest.fn();
    const screen = renderTripPeriodChrome(1376, 1032, { onPeriodRowLayout });

    fireEvent(screen.getByTestId("period-header-row"), "layout", {
      nativeEvent: { layout: { x: 16, y: 83, width: 560, height: 41 } },
    });

    expect(onPeriodRowLayout).toHaveBeenCalledWith(83);
  });

  it("shows no status mark while there is nothing to say", () => {
    const screen = renderTripPeriodChrome(390, 844);

    expect(screen.queryByTestId("period-status")).toBeNull();
  });

  it.each([
    [1194, 834],
    [736, 414],
  ])("keeps the date line off the title at %dx%d", (width, height) => {
    const screen = renderTripPeriodChrome(width, height);
    const dateHeader = flattenStyle(screen, "period-date-header");

    expect(Number(dateHeader.marginBottom)).toBeGreaterThanOrEqual(0);
  });

  it("keeps the switch within the width of a control on wide windows", () => {
    const layout = layoutFor({ width: 1194, height: 834 });
    const row = flattenStyle(
      renderTripPeriodChrome(1194, 834),
      "period-header-row"
    );

    expect(row.maxWidth).toBe(layout.controlMaxWidth);
    expect(Number(row.marginTop)).toBeGreaterThanOrEqual(0);
  });
});
