import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent } from "@testing-library/react-native";

import TripSwipeLeaveAction from "../../components/ProfileOutput/TripSwipeLeaveAction";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";

describe("TripSwipeLeaveAction", () => {
  it("is one red button with the exit icon above its label, both centered", () => {
    const onPress = jest.fn();
    const screen = renderWithAppProviders(
      <TripSwipeLeaveAction onPress={onPress} />,
      { wrapNavigation: false }
    );

    const button = screen.getByTestId("trip-swipe-leave-action");
    const rawStyle = button.props.style;
    const style = StyleSheet.flatten(
      typeof rawStyle === "function" ? rawStyle({ pressed: false }) : rawStyle
    ) as Record<string, unknown>;

    expect(button.props.accessibilityRole).toBe("button");
    expect(button.props.accessibilityLabel).toBe(i18n.t("leaveTrip"));
    expect(screen.getByTestId("icon-exit-outline")).toBeTruthy();
    expect(screen.getByText(i18n.t("leaveTrip"))).toBeTruthy();

    expect(style.alignItems).toBe("center");
    expect(style.justifyContent).toBe("center");
    // the darker red, which small white text can be read on
    expect(style.backgroundColor).toBe(GlobalStyles.colors.error500);
    expect(style.paddingLeft).toBeUndefined();
    expect(style.paddingTop).toBeUndefined();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
