import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import PillTabs from "../../components/UI/PillTabs";
import { Colors } from "../../constants/theme";

const VIEWS = [
  { value: 0, label: "Categories", testID: "tab-categories" },
  { value: 1, label: "Nomads", testID: "tab-nomads" },
  { value: 2, label: "Countries", testID: "tab-countries" },
  { value: 3, label: "Currencies", testID: "tab-currencies" },
];

function renderTabs(value = 1, inset?: number) {
  const onChange = jest.fn();
  const screen = render(
    <PillTabs<number>
      testID="views"
      options={VIEWS}
      value={value}
      onChange={onChange}
      inset={inset}
    />,
  );
  return { screen, onChange };
}

const styleOf = (screen: ReturnType<typeof render>, testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

describe("PillTabs", () => {
  beforeEach(() => {
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  it("shows every option as a tab and marks the chosen one", () => {
    const { screen } = renderTabs();

    expect(
      screen
        .getAllByRole("tab")
        .map((tab) => [
          tab.props.accessibilityLabel,
          tab.props.accessibilityState.selected,
        ]),
    ).toEqual([
      ["Categories", false],
      ["Nomads", true],
      ["Countries", false],
      ["Currencies", false],
    ]);
  });

  it("fills the chosen pill in the brand color", () => {
    const { screen } = renderTabs();

    expect(styleOf(screen, "tab-nomads").backgroundColor).toBe(Colors.brand);
    expect(
      StyleSheet.flatten(screen.getByText("Nomads").props.style).color,
    ).toBe(Colors.onBrand);
    expect(styleOf(screen, "tab-countries").backgroundColor).toBe(
      Colors.surface,
    );
    expect(
      StyleSheet.flatten(screen.getByText("Countries").props.style).color,
    ).toBe(Colors.ink2);
  });

  it("hands over the value of the pill that was tapped, with a light tap of the Taptic Engine", () => {
    const { screen, onChange } = renderTabs();

    fireEvent.press(screen.getByTestId("tab-currencies"));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(3);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the chosen pill is tapped again", () => {
    const { screen, onChange } = renderTabs();

    fireEvent.press(screen.getByTestId("tab-nomads"));

    expect(onChange).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it("scrolls sideways, starting at the gutter of the page", () => {
    const { screen } = renderTabs(0, 24);
    const scroll = screen.getByTestId("views");

    expect(scroll.props.horizontal).toBe(true);
    expect(scroll.props.showsHorizontalScrollIndicator).toBe(false);
    expect(
      StyleSheet.flatten(scroll.props.contentContainerStyle).paddingHorizontal,
    ).toBe(24);
  });

  it("keeps a long word on one line", () => {
    const { screen } = renderTabs();

    expect(screen.getByText("Currencies").props.numberOfLines).toBe(1);
  });
});
