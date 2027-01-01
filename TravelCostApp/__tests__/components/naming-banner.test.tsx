import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import NamingBanner from "../../components/UI/NamingBanner";
import { TOUCH_TARGET } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

describe("NamingBanner", () => {
  it("asks for a name for the first Trip and takes later for an answer", () => {
    const screen = render(
      <NamingBanner onNameIt={jest.fn()} onLater={jest.fn()} />,
    );

    expect(screen.getByText(i18n.t("namingBannerText"))).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByText(i18n.t("later"))).toBeTruthy();
    expect(screen.getByText(i18n.t("namingBannerNameIt"))).toBeTruthy();
  });

  it("opens the naming of the Trip", () => {
    const onNameIt = jest.fn();
    const onLater = jest.fn();
    const screen = render(
      <NamingBanner onNameIt={onNameIt} onLater={onLater} />,
    );

    fireEvent.press(screen.getByTestId("naming-banner-name-it"));

    expect(onNameIt).toHaveBeenCalledTimes(1);
    expect(onLater).not.toHaveBeenCalled();
  });

  it("leaves the Trip without a name for now", () => {
    const onNameIt = jest.fn();
    const onLater = jest.fn();
    const screen = render(
      <NamingBanner onNameIt={onNameIt} onLater={onLater} />,
    );

    fireEvent.press(screen.getByTestId("naming-banner-later"));

    expect(onLater).toHaveBeenCalledTimes(1);
    expect(onNameIt).not.toHaveBeenCalled();
  });

  it("gives both answers the room a finger needs", () => {
    const screen = render(
      <NamingBanner onNameIt={jest.fn()} onLater={jest.fn()} />,
    );

    for (const testID of ["naming-banner-name-it", "naming-banner-later"]) {
      const { style, hitSlop } = screen.getByTestId(testID).props;
      const reach =
        Number(StyleSheet.flatten(style).minHeight) +
        (hitSlop?.top ?? 0) +
        (hitSlop?.bottom ?? 0);

      expect(reach).toBeGreaterThanOrEqual(TOUCH_TARGET);
    }
  });
});
