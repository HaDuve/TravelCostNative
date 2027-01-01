import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { Ionicons } from "@expo/vector-icons";

import RoundIconButton from "../../components/UI/RoundIconButton";
import { Colors, TOUCH_TARGET } from "../../constants/theme";

function renderButton(
  props: Partial<React.ComponentProps<typeof RoundIconButton>> = {},
) {
  const onPress = jest.fn();
  const screen = render(
    <RoundIconButton
      testID="search"
      icon="search"
      accessibilityLabel="Find expenses"
      onPress={onPress}
      {...props}
    />,
  );
  const style = StyleSheet.flatten(screen.getByTestId("search").props.style);
  return { screen, onPress, style };
}

const iconColor = (screen: ReturnType<typeof render>) =>
  screen.UNSAFE_getByType(Ionicons).props.color;

describe("RoundIconButton", () => {
  it("is a button with a name that does what it is given on a tap", () => {
    const { screen, onPress } = renderButton();

    fireEvent.press(screen.getByRole("button", { name: "Find expenses" }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("icon-search")).toBeTruthy();
  });

  it("is a circle on a surface of its own", () => {
    const { style, screen } = renderButton();

    expect(style.width).toBe(style.height);
    expect(style.borderRadius).toBe(Number(style.width) / 2);
    expect(style.backgroundColor).toBe(Colors.surface);
    expect(iconColor(screen)).toBe(Colors.ink);
  });

  it("answers a finger beside it when it is smaller than a finger needs", () => {
    const { screen, style } = renderButton({ size: 28 });
    const slop = screen.getByTestId("search").props.hitSlop;

    expect(slop).toBeGreaterThan(0);
    expect(Number(style.width) + 2 * slop).toBeGreaterThanOrEqual(TOUCH_TARGET);
  });

  it("needs no extra room when it is large enough", () => {
    const { screen } = renderButton({ size: 48 });

    expect(screen.getByTestId("search").props.hitSlop).toBe(0);
  });

  it("is filled in the brand color while the thing it switches is on", () => {
    const { screen, style } = renderButton({ active: true });

    expect(style.backgroundColor).toBe(Colors.brand);
    expect(iconColor(screen)).toBe(Colors.onBrand);
    expect(screen.getByTestId("search").props.accessibilityState.selected).toBe(
      true,
    );
  });

  it("has no surface where it sits on a card", () => {
    const { style } = renderButton({ variant: "plain" });

    expect(style.backgroundColor).toBeUndefined();
    expect(style.borderWidth).toBeUndefined();
  });

  it("is red where it deletes something", () => {
    const { screen } = renderButton({ tone: "danger", icon: "trash-outline" });

    expect(iconColor(screen)).toBe(Colors.negativeText);
  });

  it("shows a dot while something new waits behind it", () => {
    const { screen } = renderButton({ badge: true });

    expect(
      StyleSheet.flatten(screen.getByTestId("search-badge").props.style)
        .backgroundColor,
    ).toBe(Colors.negative);
    expect(renderButton().screen.queryByTestId("search-badge")).toBeNull();
  });
});
