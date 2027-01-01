import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import MoreOptionsToggle from "../../components/UI/MoreOptionsToggle";
import { TOUCH_TARGET } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

describe("MoreOptionsToggle", () => {
  it("offers more options while they are closed", () => {
    const screen = render(
      <MoreOptionsToggle
        testID="toggle"
        expanded={false}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText(i18n.t("showMoreOptions"))).toBeTruthy();
    expect(screen.getByTestId("icon-chevron-down")).toBeTruthy();
    expect(screen.getByTestId("toggle").props.accessibilityState).toEqual({
      expanded: false,
    });
  });

  it("offers fewer options while they are open", () => {
    const screen = render(
      <MoreOptionsToggle testID="toggle" expanded onPress={jest.fn()} />,
    );

    expect(screen.getByText(i18n.t("showLessOptions"))).toBeTruthy();
    expect(screen.getByTestId("icon-chevron-up")).toBeTruthy();
    expect(screen.getByTestId("toggle").props.accessibilityState).toEqual({
      expanded: true,
    });
  });

  it("says what it opens in few words, in every language", () => {
    for (const locale of ["en", "de", "fr", "ru"]) {
      for (const key of ["showMoreOptions", "showLessOptions"]) {
        expect(i18n.t(key, { locale }).length).toBeLessThanOrEqual(16);
      }
      expect(i18n.t("showMoreOptions", { locale })).not.toBe(
        i18n.t("showLessOptions", { locale }),
      );
    }
  });

  it("is a button that is as tall as a finger needs", () => {
    const onPress = jest.fn();
    const screen = render(
      <MoreOptionsToggle testID="toggle" expanded={false} onPress={onPress} />,
    );

    fireEvent.press(screen.getByRole("button"));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(
      Number(
        StyleSheet.flatten(screen.getByTestId("toggle").props.style).minHeight,
      ),
    ).toBeGreaterThanOrEqual(TOUCH_TARGET);
  });

  it("takes a label of its own", () => {
    const screen = render(
      <MoreOptionsToggle
        expanded={false}
        onPress={jest.fn()}
        label="Budget per Nomad"
      />,
    );

    expect(screen.getByText("Budget per Nomad")).toBeTruthy();
    expect(screen.queryByText(i18n.t("showMoreOptions"))).toBeNull();
  });
});
